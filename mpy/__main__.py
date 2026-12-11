import math
import time
import audio_service
try:
    import ubinascii as binascii
except ImportError:
    import binascii
try:
    import ujson as json
except ImportError:
    import json
try:
    import uos as os
except ImportError:
    import os
try:
    import mpy_button
except ImportError:
    mpy_button = None

import micropyxel as pyxel
import mpy_message
import mpyvm_event
from pyxel_prompt_sound import PromptSoundPlayer

PROTOCOL = "HAD1"
CONFIG_PATH = "/ha_dashboard_config.json"
WIDTH = 32
HEIGHT = 16
FPS = 30
BLACK = 0
WHITE = 7
RED = 8
YELLOW = 10
GRAY = 13
REMINDER_ENTER_MS = 800
REMINDER_ARROW_STEP_MS = 240
MAX_NOTIFICATIONS = 4
ACK_RETRY_MS = 200
STATE_FRESH_MS = 30000
STATE_REQUEST_DEDUP_MS = 2000
SYNC_REQUEST_MS = 300000
STARTUP_SCREEN_MS = 3000
CARD_STATE_HOLD_MS = 5000
CARD_TEXT_STEP_MS = 120
CARD_TRANSITION_MS = 760
CARD_TRANSITION_OFFSET = 6
PAGE_SLIDE_MS = 400
ICON_X = 0
ICON_WIDTH = 8
ICON_HEIGHT = 16
TEXT_X = ICON_WIDTH
TEXT_WIDTH = WIDTH - TEXT_X
NAME_MAX_LENGTH = 5
STATE_TEXT_Y = 2
NAME_TEXT_Y = 10
CLICK_EVENTS = ("click", "single", "single_click", "tap", "hit")
DEFAULT_SOUND_VOLUME = 100
SOUND_PACKETS_PER_UPDATE = 5
REMINDER_SOUND = "reminder.opus"
ICON_BANK = 0
ICON_PATH = "assets/board-icons.png"
ICON_COLUMNS = 32
ICON_SLOT_COUNT = 512
TEMPERATURE_CLASSES = ("temperature", "apparent_temperature", "dew_point")

DIGITS_3X5 = (
(7, 5, 5, 5, 7), (2, 6, 2, 2, 7), (7, 1, 7, 4, 7),
(7, 1, 7, 1, 7), (5, 5, 7, 1, 1), (7, 4, 7, 1, 7),
(7, 4, 7, 5, 7), (7, 1, 1, 1, 1), (7, 5, 7, 5, 7),
(7, 5, 7, 1, 7),
)

def ticks_ms():
    return time.ticks_ms()

def ticks_diff(a, b):
    return time.ticks_diff(a, b)

def ticks_add(value, delta):
    return time.ticks_add(value, delta)

def clean_text(value, fallback="Entity", limit=48):
    text = str(value or "").strip()
    return (text or fallback)[:limit]

def normalize_status_lines(values):
    result = []
    for value in values if isinstance(values, list) else []:
        if isinstance(value, dict):
            label = clean_text(value.get("label") or value.get("name"), "", 20)
            content = clean_text(value.get("value"), "", 24)
            unit = clean_text(value.get("unit"), "", 8)
            text = ("%s:%s%s" % (label, content, unit)) if label else ("%s%s" % (content, unit))
        else:
            text = clean_text(value, "", 48)
        if text and text not in result:
            result.append(text)
    return result

def board_short_name(*values):
    for value in values:
        text = "".join(char for char in str(value or "").upper()
                       if "A" <= char <= "Z" or "0" <= char <= "9" or char == "-")
        if text:
            return text[:NAME_MAX_LENGTH]
    return "HASS"


def normalize_icon_slot(slot, fallback=0):
    if isinstance(slot, int) and 0 <= slot < ICON_SLOT_COUNT:
        return slot
    return fallback


def icon_origin(slot):
    return (slot % ICON_COLUMNS) * ICON_WIDTH, (slot // ICON_COLUMNS) * ICON_HEIGHT


def normalize_item(value):
    if not isinstance(value, dict):
        return None
    source = clean_text(value.get("source"), "", 16)
    entity_id = clean_text(value.get("entity_id") or value.get("entityId"), "", 96)
    if not source or not entity_id:
        return None
    return {
        "source": source,
        "entity_id": entity_id,
        "deviceId": clean_text(value.get("deviceId"), "__unassigned__", 96),
        "deviceClass": clean_text(value.get("deviceClass") or value.get("device_class"), "", 64).lower(),
        "domain": clean_text(value.get("domain") or entity_id.split(".")[0], "unknown", 32),
        "name": clean_text(value.get("name") or value.get("displayName"), entity_id, 48),
        "shortName": board_short_name(value.get("shortName"), value.get("name") or value.get("displayName"),
                                      entity_id.split(".", 1)[-1]),
        "iconSlot": normalize_icon_slot(value.get("iconSlot")),
        "state": clean_text(value.get("state"), "--", 24),
        "states": normalize_status_lines(value.get("states") or value.get("statusLines")),
    }

def compact_temperature(item, state):
    if item.get("domain") != "sensor" or item.get("deviceClass") not in TEMPERATURE_CLASSES:
        return ""
    unit = state[-1:] if state[-1:] in ("C", "F", "K") else ""
    number = state[:-1].rstrip(" °") if unit else state
    try:
        value = float(number)
    except ValueError:
        return ""
    if not math.isfinite(value):
        return ""
    # The built-in font has no degree glyph.
    return ("%.1f" % value) + unit

class HaStateBoard:
    def __init__(self):
        self.config_revision, self.items, self.settings, self.reminder_scope = self.load_config()
        self.config_sequence = 0
        self.config_chunks = {}
        self.config_receiving = None
        self.index = 0
        self.notifications = []
        now = ticks_ms()
        self.state_request_pending = bool(self.items)
        self.last_sync_request_ms = ticks_add(now, -SYNC_REQUEST_MS)
        self.marquee_offset = 0
        self.marquee_tick = now
        self.card_item_key = None
        self.card_state_index = 0
        self.card_phase = "hold"
        self.card_phase_started_ms = now
        self.card_transition_from = 0
        self.card_transition_to = 0
        self.card_started_ms = now
        self.card_completed_once = False
        self.page_slide = None
        self.startup_until = None
        self.audio = audio_service.audio
        self.audio_initialized = False
        self.sound = PromptSoundPlayer(audio=self.audio, asset_root="assets", debug=False, log_prefix="[HaDashboardSound]", packets_per_update=SOUND_PACKETS_PER_UPDATE, stop_handler=self.stop_sound)
        pyxel.init(start_audio=False)
        self.load_assets()
        self.prepare_sound()
        self.clear_touch()
        mpy_message.onMessage(self.on_message)

    def normalize_settings(self, value):
        value = value if isinstance(value, dict) else {}
        interval = value.get("carouselInterval", 60)
        volume = value.get("soundVolume", DEFAULT_SOUND_VOLUME)
        return {
            "carouselMode": "manual" if value.get("carouselMode") == "manual" else "auto",
            "carouselInterval": interval if interval in (10, 20, 30, 60) else 60,
            "soundEnabled": value.get("soundEnabled", True) is not False,
            "soundVolume": min(100, max(0, volume)) if type(volume) is int else DEFAULT_SOUND_VOLUME,
        }

    def carousel_due(self, now):
        return (self.settings["carouselMode"] == "auto"
                and ticks_diff(now, self.card_started_ms) >= self.settings["carouselInterval"] * 1000)

    def find_item(self, source, entity_id):
        for item in self.items:
            if item["source"] == source and item["entity_id"] == entity_id:
                return item
        return None

    def load_config(self):
        for path in (CONFIG_PATH, CONFIG_PATH + ".bak"):
            try:
                with open(path, "r") as stream:
                    config = json.load(stream)
                return config["revision"], config["items"], self.normalize_settings(config["settings"]), config.get("reminderScope", "")
            except Exception:
                pass
        return "", [], self.normalize_settings({}), ""

    def receive_config(self, parts):
        revision, sequence, index, count, chunk = parts
        try:
            sequence, index, count = int(sequence), int(index), int(count)
            if len(revision) != 24 or not 0 <= index < count <= 456 or sequence < self.config_sequence:
                return
            if sequence > self.config_sequence:
                self.config_sequence = sequence
                self.config_receiving = (revision, count)
                self.config_chunks = {}
            if self.config_receiving != (revision, count):
                return
            if revision == self.config_revision:
                if index == count - 1:
                    self.report(PROTOCOL + "|CFGACK|" + revision)
                return
            self.config_chunks[index] = binascii.a2b_base64(chunk.encode())
            if len(self.config_chunks) != count:
                return
            config = json.loads(b"".join(self.config_chunks[i] for i in range(count)).decode("utf-8"))
            self.config_chunks = {}
            items = [normalize_item(item) for item in config["items"]]
            if any(item is None for item in items):
                return
            settings = self.normalize_settings(config["settings"])
            scope = config.get("reminderScope", "")
            with open(CONFIG_PATH + ".tmp", "w") as stream:
                json.dump({"revision": revision, "items": items, "settings": settings, "reminderScope": scope}, stream)
            try:
                os.stat(CONFIG_PATH)
            except OSError:
                pass
            else:
                try:
                    os.remove(CONFIG_PATH + ".bak")
                except OSError:
                    pass
                os.rename(CONFIG_PATH, CONFIG_PATH + ".bak")
            os.rename(CONFIG_PATH + ".tmp", CONFIG_PATH)
            states = {self.item_key(item): item for item in self.items}
            for item in items:
                previous = states.get(self.item_key(item))
                if previous:
                    item["state"] = previous.get("state", "--")
                    item["states"] = previous.get("states", [])
                    item["iconSlot"] = normalize_icon_slot(previous.get("iconSlot"), item["iconSlot"])
            self.items, self.settings = items, settings
            self.page_slide = None
            self.config_revision = revision
            self.index = min(self.index, max(0, len(items) - 1))
            scope_changed = self.reminder_scope != scope
            self.reminder_scope = scope
            if scope_changed:
                self.notifications.clear()
            if scope_changed or not settings["soundEnabled"] or settings["soundVolume"] == 0:
                self.stop_sound()
            if items:
                now = ticks_ms()
                self.reset_card_cycle(items[self.index], now)
            self.state_request_pending = bool(items)
            self.report(PROTOCOL + "|CFGACK|" + revision)
        except Exception as exc:
            print("[HaStateBoard] config apply failed:", exc)

    def on_message(self, message):
        message = str(message or "").strip()
        parts = message.split("|", 2)
        if len(parts) == 3 and parts[0] == PROTOCOL and parts[1] in ("NOTIFY", "NOTICE"):
            self.receive_notification(parts[2], requires_ack=parts[1] == "NOTIFY")
            return
        parts = message.split("|")
        if len(parts) < 2 or parts[0] != PROTOCOL:
            return
        command = parts[1]
        if command == "CFG" and len(parts) == 7:
            self.receive_config(parts[2:])
        elif command == "STATE" and len(parts) >= 5:
            item = self.find_item(parts[2], parts[3])
            if item is not None:
                state = clean_text(parts[4], "--", 24)
                if len(parts) > 5 and parts[-1].startswith("@icon="):
                    raw_slot = parts.pop()[6:]
                    if 1 <= len(raw_slot) <= 3 and all("0" <= char <= "9" for char in raw_slot):
                        item["iconSlot"] = normalize_icon_slot(int(raw_slot), item.get("iconSlot", 0))
                states = normalize_status_lines(parts[5:])
                changed = item.get("state") != state or item.get("states") != states
                active = changed and self.items and self.items[self.index] is item
                previous_count = len(self.state_lines(item)) if active else 0
                item["state"] = state
                item["states"] = states
                item["state_received_ms"] = ticks_ms()
                # Frequent updates must let the current field finish its turn.
                if active and len(self.state_lines(item)) != previous_count:
                    self.reset_card_cycle(item, preserve_hold=True)

    def report(self, message):
        try:
            return mpyvm_event.report(mpyvm_event.INFO, 0, message)
        except Exception as exc:
            print("[HaStateBoard] report failed:", exc)
            return False

    def request_sync(self):
        self.report(PROTOCOL + "|SYNC" + ("|" + self.config_revision if self.config_revision else ""))

    def request_state(self, now):
        # Firmware event messages can carry only 63 bytes of text.
        self.items[self.index]["state_requested_ms"] = now
        self.report("%s|GET|%s|%d" % (PROTOCOL, self.config_revision, self.index))

    def receive_notification(self, payload, requires_ack):
        if len(self.notifications) >= MAX_NOTIFICATIONS:
            return
        try:
            card = json.loads(payload)
            notification_id = card["id"]
            ttl = card["ttl"]
            if (not self.reminder_scope or card.get("scope") != self.reminder_scope
                    or not isinstance(notification_id, str) or len(notification_id) != 36
                    or not isinstance(ttl, int) or not 0 < ttl <= 300000
                    or any(item["id"] == notification_id for item in self.notifications)):
                return
            item = {
                "id": notification_id,
                "title": clean_text(card.get("title"), "REMINDER", 36),
                "until": ticks_add(ticks_ms(), ttl),
                "sound": card.get("sound") is True,
                "requires_ack": requires_ack,
            }
        except (ValueError, TypeError, KeyError, AttributeError):
            return
        if not self.notifications:
            self.start_notification(item)
        self.notifications.append(item)

    def start_notification(self, card):
        card["entered"] = ticks_ms()
        self.marquee_offset = 0
        self.marquee_tick = card["entered"]
        if self.settings["soundEnabled"] and self.settings["soundVolume"] > 0 and card["sound"]:
            self.play_sound(REMINDER_SOUND, interrupt=True)
        else:
            self.stop_sound()

    def update_notification(self, now, clicked):
        card = self.notifications[0]
        if ticks_diff(now, card["until"]) < 0:
            if card["requires_ack"]:
                retry_at = card.get("ack_retry_at")
                if retry_at is None:
                    if not clicked:
                        return
                    print("[HaStateBoard] TAP received")
                elif ticks_diff(now, retry_at) < 0:
                    return
                if not self.report(PROTOCOL + "|ACK|" + card["id"]):
                    if retry_at is None:
                        print("[HaStateBoard] TAP ACK report failed; retrying")
                    card["ack_retry_at"] = ticks_add(now, ACK_RETRY_MS)
                    return
                print("[HaStateBoard] TAP ACK submitted")
            elif not clicked:
                return
        self.notifications.pop(0)
        while self.notifications and ticks_diff(now, self.notifications[0]["until"]) >= 0:
            self.notifications.pop(0)
        if self.notifications:
            self.start_notification(self.notifications[0])
        else:
            self.stop_sound()

    def clear_touch(self):
        if mpy_button is None:
            print("[HaStateBoard] mpy_button unavailable")
            return
        try:
            mpy_button.clear()
        except Exception as exc:
            print("[HaStateBoard] touch clear failed:", exc)

    def consume_click(self):
        if mpy_button is None:
            return False
        clicked = False
        try:
            while True:
                event = mpy_button.get()
                if event is None:
                    break
                if str(event).strip().lower() in CLICK_EVENTS:
                    clicked = True
        except Exception as exc:
            print("[HaStateBoard] touch read failed:", exc)
        return clicked

    def start(self):
        self.startup_until = ticks_add(ticks_ms(), STARTUP_SCREEN_MS)
        pyxel.run(self.update, self.draw, fps=FPS, on_exit=self.on_exit)

    def update(self, runtime=None):
        self.sound.update(budget_packets=SOUND_PACKETS_PER_UPDATE)
        now = ticks_ms()
        if self.startup_until is not None and ticks_diff(now, self.startup_until) >= 0:
            self.startup_until = None
            if self.items:
                self.reset_card_cycle(self.items[self.index], now)
            if self.notifications:
                self.notifications[0]["entered"] = now
                self.marquee_offset = 0
                self.marquee_tick = now
        startup = self.startup_until is not None
        clicked = self.consume_click() and not startup
        if self.notifications:
            self.update_notification(now, clicked)
        elif clicked and self.items:
            self.advance_entity(now)
        if ticks_diff(now, self.marquee_tick) >= 180:
            self.marquee_tick = now
            self.marquee_offset += 1
        if ticks_diff(now, self.last_sync_request_ms) >= SYNC_REQUEST_MS:
            self.request_sync()
            self.last_sync_request_ms = now
        if self.items:
            if not startup:
                self.update_card_cycle(now)
            if self.state_request_pending:
                self.state_request_pending = False
                self.request_state(now)

    def item_key(self, item):
        return "%s|%s" % (item.get("source", ""), item.get("entity_id", ""))

    def state_lines(self, item):
        primary = clean_text(item.get("state"), "--", 24)
        result = [compact_temperature(item, primary) or primary]
        for text in item.get("states") or []:
            value = clean_text(text, "", 48)
            if value and value.upper() != primary.upper() and value not in result:
                result.append(value)
        return result

    def reset_card_cycle(self, item, now=None, preserve_hold=False):
        now = ticks_ms() if now is None else now
        started = self.card_started_ms if preserve_hold and self.card_item_key == self.item_key(item) else now
        self.card_item_key = self.item_key(item)
        self.card_state_index = 0
        self.card_phase = "display"
        self.card_phase_started_ms = now
        self.card_transition_from = 0
        self.card_transition_to = 0
        self.card_started_ms = started
        self.card_completed_once = False

    def advance_entity(self, now=None):
        if not self.items or self.page_slide is not None:
            return
        now = ticks_ms() if now is None else now
        changed = len(self.items) > 1
        if changed:
            outgoing = self.items[self.index]
            self.page_slide = (outgoing.copy(), self.card_status_text(outgoing, now), now)
        self.index = (self.index + 1) % len(self.items)
        item = self.items[self.index]
        self.reset_card_cycle(item, now)
        if changed:
            received = item.get("state_received_ms")
            requested = item.get("state_requested_ms")
            if received is not None and 0 <= ticks_diff(now, received) < STATE_FRESH_MS:
                return
            if requested is not None and 0 <= ticks_diff(now, requested) < STATE_REQUEST_DEDUP_MS:
                return
            self.state_request_pending = True

    def begin_next_state(self, now, lines):
        if self.card_state_index + 1 < len(lines):
            self.card_phase = "transition"
            self.card_phase_started_ms = now
            self.card_transition_from = self.card_state_index
            self.card_transition_to = self.card_state_index + 1
            return
        self.card_completed_once = True
        if self.carousel_due(now):
            self.advance_entity(now)
            return
        if len(lines) > 1:
            self.card_phase = "transition"
            self.card_phase_started_ms = now
            self.card_transition_from = self.card_state_index
            self.card_transition_to = 0
        else:
            self.card_phase = "display"
            self.card_phase_started_ms = now

    def update_card_cycle(self, now):
        item = self.items[self.index]
        if self.page_slide is not None:
            if ticks_diff(now, self.page_slide[2]) < PAGE_SLIDE_MS:
                return
            self.page_slide = None
            self.reset_card_cycle(item, now)
        if self.card_item_key != self.item_key(item):
            self.reset_card_cycle(item, now)
        lines = self.state_lines(item)
        if self.carousel_due(now) and (len(lines) == 1 or self.card_completed_once):
            self.advance_entity(now)
            return
        if self.card_phase == "transition":
            if ticks_diff(now, self.card_phase_started_ms) >= CARD_TRANSITION_MS:
                self.card_state_index = min(self.card_transition_to, len(lines) - 1)
                self.card_phase = "display"
                self.card_phase_started_ms = now
            return
        self.card_state_index = min(self.card_state_index, len(lines) - 1)
        text = lines[self.card_state_index]
        width = len(text) * 4
        elapsed = max(0, ticks_diff(now, self.card_phase_started_ms))
        complete = elapsed >= CARD_STATE_HOLD_MS if width <= TEXT_WIDTH else (elapsed // CARD_TEXT_STEP_MS) >= width + TEXT_WIDTH
        if complete:
            self.begin_next_state(now, lines)

    def load_assets(self):
        try:
            atlas = pyxel.images(ICON_BANK)
            atlas.load_from_png(0, 0, ICON_PATH, True)
        except Exception as exc:
            print("[HaStateBoard] icon load failed:", exc)

    def ensure_audio(self):
        if self.audio_initialized:
            return True
        try:
            self.audio.init(enable_input=False, enable_output=True, with_opus_encoder=False, with_opus_decoder=True)
            self.audio_initialized = True
            return True
        except Exception as exc:
            print("[HaStateBoard] audio init failed:", exc)
            return False

    def prepare_sound(self):
        return self.ensure_audio() and self.sound.preload(REMINDER_SOUND)

    def play_sound(self, path, interrupt=True):
        if not self.ensure_audio():
            return False
        try:
            self.audio.configure(output_volume=self.settings["soundVolume"])
        except Exception as exc:
            print("[HaStateBoard] audio volume update failed:", exc)
            return False
        return self.sound.play(path, interrupt=interrupt)

    def stop_sound(self, player=None):
        return (player or self.sound).cancel()

    def draw(self, runtime=None):
        pyxel.cls(BLACK)
        if self.startup_until is None and self.notifications:
            self.draw_reminder(self.notifications[0])
        elif self.startup_until is not None or not self.items:
            self.draw_board_icon(0, (WIDTH - ICON_WIDTH) // 2)
        elif self.page_slide is not None:
            self.draw_page_slide(ticks_ms())
        else:
            self.draw_state_card(self.items[self.index])

    def draw_page_slide(self, now):
        outgoing, outgoing_text, started = self.page_slide
        elapsed = min(PAGE_SLIDE_MS, max(0, ticks_diff(now, started)))
        # Ease out as the new card settles into place.
        offset = WIDTH * elapsed * (2 * PAGE_SLIDE_MS - elapsed) // (PAGE_SLIDE_MS * PAGE_SLIDE_MS)
        try:
            if offset < WIDTH:
                pyxel.clip(offset, 0, WIDTH - offset, HEIGHT)
                self.draw_state_card(outgoing, offset, outgoing_text)
            if offset > 0:
                pyxel.clip(0, 0, offset, HEIGHT)
                incoming = self.items[self.index]
                self.draw_state_card(incoming, offset - WIDTH, self.card_status_text(incoming, started))
        finally:
            pyxel.clip()
        if 0 < offset < WIDTH:
            pyxel.line(offset, 0, offset, HEIGHT - 1, GRAY)

    def card_status_text(self, item, now):
        lines = self.state_lines(item)
        if self.card_phase == "transition" and len(lines) > 1:
            elapsed = max(0, ticks_diff(now, self.card_phase_started_ms))
            step = min(CARD_TRANSITION_OFFSET, (elapsed * CARD_TRANSITION_OFFSET) // CARD_TRANSITION_MS)
            old_index = min(self.card_transition_from, len(lines) - 1)
            new_index = min(self.card_transition_to, len(lines) - 1)
            return ((lines[old_index], STATE_TEXT_Y - step, None),
                    (lines[new_index], STATE_TEXT_Y + CARD_TRANSITION_OFFSET - step, None))
        index = min(self.card_state_index, len(lines) - 1)
        text = lines[index]
        return ((text, STATE_TEXT_Y, self.state_text_x(text, now)),)

    def draw_state_card(self, item, offset=0, status_text=None):
        if status_text is None:
            status_text = self.card_status_text(item, ticks_ms())
        for text, y, x in status_text:
            self.draw_right_text(text, y, RED, x, offset)
        # Mask pixels of the moving text before drawing the fixed name and icon.
        pyxel.rect(offset + TEXT_X, HEIGHT // 2, TEXT_WIDTH, HEIGHT // 2, BLACK)
        pyxel.rect(offset + ICON_X, 0, ICON_WIDTH, HEIGHT, BLACK)
        name = item.get("shortName") or board_short_name(item.get("name"), item.get("entity_id", "").split(".", 1)[-1])
        self.draw_right_text(name, NAME_TEXT_Y, WHITE, offset=offset)
        self.draw_board_icon(item.get("iconSlot"), offset)

    def draw_board_icon(self, slot, offset=0):
        source_x, source_y = icon_origin(normalize_icon_slot(slot))
        pyxel.blt(offset + ICON_X, 0, ICON_BANK, source_x, source_y, ICON_WIDTH, ICON_HEIGHT, BLACK)

    def draw_right_text(self, text, y, color, x=None, offset=0):
        text = str(text)
        width = len(text) * 4
        if x is None:
            x = TEXT_X + max(0, (TEXT_WIDTH - width) // 2)
        pyxel.text(offset + x, y, text, color)

    def state_text_x(self, text, now):
        width = len(str(text)) * 4
        if width <= TEXT_WIDTH:
            return TEXT_X + (TEXT_WIDTH - width) // 2
        elapsed = max(0, ticks_diff(now, self.card_phase_started_ms))
        return WIDTH - (elapsed // CARD_TEXT_STEP_MS)

    def draw_countdown(self, y, seconds):
        digits = "%02d" % seconds
        cursor = (WIDTH - (len(digits) * 4 - 1)) // 2
        for value in digits:
            rows = DIGITS_3X5[int(value)]
            for row in range(5):
                for col in range(3):
                    if rows[row] & (4 >> col):
                        pyxel.pset(cursor + col, y + row + 1, RED)
            cursor += 4

    def draw_reminder(self, card):
        now = ticks_ms()
        elapsed = max(0, ticks_diff(now, card["entered"]))
        offset_y = -HEIGHT + min(HEIGHT, elapsed * HEIGHT // REMINDER_ENTER_MS)
        remaining_ms = max(0, ticks_diff(card["until"], now))
        remaining = (remaining_ms + 999) // 1000
        requires_ack = card["requires_ack"]
        pyxel.line(7, offset_y, 23, offset_y, WHITE)
        pyxel.line(6, offset_y + 1, 6, offset_y + 14, WHITE)
        pyxel.line(24, offset_y + 1, 24, offset_y + 14, WHITE)
        center = WIDTH // 2
        if requires_ack:
            pyxel.line(7, offset_y + 15, center - 3, offset_y + 15, WHITE)
            pyxel.line(center + 1, offset_y + 15, 23, offset_y + 15, WHITE)
        else:
            pyxel.line(7, offset_y + 15, 23, offset_y + 15, WHITE)
        pyxel.rect(7, offset_y + 1, 17, 6, WHITE)
        self.draw_countdown(offset_y, remaining)
        panel_y = offset_y + 8
        title = card["title"]
        width = len(title) * 4
        text_x = 24 - (self.marquee_offset % max(1, width + 24))
        if panel_y + 6 > 0:
            top = max(0, panel_y)
            try:
                pyxel.clip(7, top, 17, panel_y + 6 - top)
                pyxel.text(text_x, panel_y, title, WHITE)
            finally:
                pyxel.clip()
        if requires_ack and elapsed >= REMINDER_ENTER_MS:
            arrow_y = HEIGHT - 3 + ((elapsed - REMINDER_ENTER_MS) // REMINDER_ARROW_STEP_MS) % 2
            pyxel.pset(center - 2, arrow_y, YELLOW)
            pyxel.pset(center, arrow_y, YELLOW)
            pyxel.pset(center - 1, arrow_y + 1, YELLOW)

    def on_exit(self, runtime, reason, exc):
        mpy_message.onMessage(None)
        try:
            self.sound.deinit()
        except Exception:
            pass
        if self.audio_initialized:
            try:
                self.audio.deinit()
            except Exception:
                pass
        pyxel.destroy()

def appMain():
    HaStateBoard().start()

if __name__ == "__main__":
    appMain()
