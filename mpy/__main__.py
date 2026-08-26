import time
import audio_service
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
import maopaoBle
from maopaoBleApp import BleAppService
from pyxel_prompt_sound import PromptSoundPlayer

APP_NAME = "HaDashboard"
APP_VERSION = "1.1.0"
PROTOCOL = "HAD1"
STORE_PATH = "/ha_dashboard_entities.json"
TEMP_PATH = "/ha_dashboard_entities.tmp"
WIDTH = 32
HEIGHT = 16
FPS = 30
BLACK = 0
WHITE = 7
RED = 8
YELLOW = 10
REMINDER_MS = 30000
REMINDER_ENTER_MS = 800
STATE_REQUEST_MS = 5000
SYNC_REQUEST_MS = 30000
CARD_ENTITY_HOLD_MS = 60000
CARD_STATE_HOLD_MS = 5000
CARD_TEXT_STEP_MS = 120
CARD_TEXT_GAP = 8
CARD_TRANSITION_MS = 760
CARD_TRANSITION_OFFSET = 6
ICON_X = 0
ICON_WIDTH = 16
TEXT_X = 16
TEXT_WIDTH = 16
STATE_TEXT_Y = 2
NAME_TEXT_Y = 10
CLICK_EVENTS = ("click", "single", "single_click", "tap", "hit")
SOUND_VOLUME = 100
SOUND_PACKETS_PER_UPDATE = 5
REMINDER_SOUND = "reminder.opus"
ICON_BANK = 0
ICON_PATH = "assets/icons.png"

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

def normalize_item(value):
    if not isinstance(value, dict):
        return None
    source = clean_text(value.get("source"), "", 16)
    entity_id = clean_text(value.get("entity_id") or value.get("entityId"), "", 96)
    if not source or not entity_id:
        return None
    notify = bool(value.get("notify", value.get("notificationsEnabled", False)))
    return {
        "source": source,
        "entity_id": entity_id,
        "domain": clean_text(value.get("domain") or entity_id.split(".")[0], "unknown", 32),
        "name": clean_text(value.get("name") or value.get("displayName"), entity_id, 48),
        "state": clean_text(value.get("state"), "--", 24).upper(),
        "states": normalize_status_lines(value.get("states") or value.get("statusLines")),
        "notify": notify,
        "sound": notify and bool(value.get("sound", value.get("soundEnabled", False))),
    }

class HaStateBoard:
    def __init__(self):
        self.items = self.load_items()
        self.index = 0
        self.reminder = None
        now = ticks_ms()
        self.last_state_request_ms = ticks_add(now, -STATE_REQUEST_MS)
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
        self.name_scroll_started_ms = now
        self.ble = BleAppService(APP_NAME, app_version=APP_VERSION, max_message=4096)
        self.ble.command("haDashboardGetConfig", self.cmd_get_config, priority=1, mutates=False)
        self.ble.command("getState", self.cmd_get_state, priority=1, mutates=False)
        self.ble.command("haDashboardSetEntity", self.cmd_set_entity, priority=1, mutates=True)
        self.ble.set_state_provider(self.state_payload)
        self.audio = audio_service.audio
        self.audio_initialized = False
        self.sound = PromptSoundPlayer(audio=self.audio, asset_root="assets", debug=False, log_prefix="[HaDashboardSound]", packets_per_update=SOUND_PACKETS_PER_UPDATE, stop_handler=self.stop_sound)
        pyxel.init(start_audio=False)
        self.load_assets()
        self.prepare_sound()
        self.clear_touch()
        mpy_message.onMessage(self.on_message)

    def load_items(self):
        try:
            with open(STORE_PATH, "r") as stream:
                raw = json.load(stream)
            result = []
            for value in raw if isinstance(raw, list) else []:
                item = normalize_item(value)
                if item is not None:
                    result.append(item)
            return result
        except Exception:
            return []

    def save_items(self):
        try:
            with open(TEMP_PATH, "w") as stream:
                json.dump(self.items, stream)
            try:
                os.remove(STORE_PATH)
            except Exception:
                pass
            os.rename(TEMP_PATH, STORE_PATH)
            return True
        except Exception as exc:
            print("[HaStateBoard] save failed:", exc)
            return False

    def state_payload(self):
        return {"ok": True, "count": len(self.items)}

    def cmd_get_state(self, params=None, message=None):
        return self.state_payload()

    def cmd_get_config(self, params=None, message=None):
        if not isinstance(params, dict):
            return {"ok": False, "error": "source and entityId are required"}
        source = clean_text(params.get("source"), "", 16)
        entity_id = clean_text(params.get("entityId"), "", 96)
        if not source or not entity_id:
            return {"ok": False, "error": "source and entityId are required"}
        return {"ok": True, "item": self.find_item(source, entity_id)}

    def cmd_set_entity(self, params=None, message=None):
        value = params.get("value") if isinstance(params, dict) and "value" in params else params
        if not isinstance(value, dict):
            return {"ok": False, "error": "invalid entity settings"}
        source = clean_text(value.get("source"), "", 16)
        entity_id = clean_text(value.get("entityId"), "", 96)
        if not source or not entity_id:
            return {"ok": False, "error": "source and entityId are required"}
        enabled = bool(value.get("enabled"))
        if not enabled:
            self.remove_item(source, entity_id)
        else:
            item = normalize_item(value)
            current = self.find_item(source, entity_id)
            if current is None:
                self.items.append(item)
            else:
                state = current.get("state", "--")
                states = current.get("states") or []
                current.update(item)
                current["state"] = state
                if not current.get("states"):
                    current["states"] = states
        saved = self.save_items()
        return {
            "ok": saved,
            "item": self.find_item(source, entity_id) if enabled else None,
            "count": len(self.items),
        }

    def find_item(self, source, entity_id):
        for item in self.items:
            if item["source"] == source and item["entity_id"] == entity_id:
                return item
        return None

    def remove_item(self, source, entity_id):
        self.items = [item for item in self.items if not (item["source"] == source and item["entity_id"] == entity_id)]
        if self.index >= len(self.items):
            self.index = 0

    def ensure_item(self, source, entity_id):
        item = self.find_item(source, entity_id)
        if item is None:
            # HAD1 SUB is also used by the legacy switch card. New BLE-managed
            # entities already exist here, so this default only preserves the
            # old switch behavior until its detail panel is migrated.
            item = normalize_item({"source": source, "entityId": entity_id, "displayName": entity_id, "notificationsEnabled": True})
            self.items.append(item)
        return item

    def on_message(self, message):
        parts = str(message or "").strip().split("|")
        if len(parts) < 2 or parts[0] != PROTOCOL:
            return
        command = parts[1]
        if command == "SUB" and len(parts) == 4:
            if self.find_item(parts[2], parts[3]) is None:
                self.ensure_item(parts[2], parts[3])
                self.save_items()
        elif command == "REMOVE" and len(parts) == 4:
            self.remove_item(parts[2], parts[3])
            self.save_items()
        elif command == "STATE" and len(parts) >= 5:
            item = self.find_item(parts[2], parts[3])
            if item is not None:
                state = clean_text(parts[4], "--", 24).upper()
                states = normalize_status_lines(parts[5:])
                changed = item.get("state") != state or item.get("states") != states
                item["state"] = state
                item["states"] = states
                if changed and self.reminder is None and self.items and self.items[self.index] is item:
                    self.reset_card_cycle(item)
        elif command == "EVENT" and len(parts) >= 6:
            item = self.find_item(parts[2], parts[3])
            if item is None:
                return
            state = clean_text(parts[5], "--", 24).upper()
            states = normalize_status_lines(parts[6:])
            changed = item.get("state") != state or item.get("states") != states
            item["state"] = state
            item["states"] = states
            if item.get("notify"):
                self.open_reminder(item, parts[4], parts[5])
            elif changed and self.items and self.items[self.index] is item:
                self.reset_card_cycle(item)

    def report(self, message):
        try:
            return mpyvm_event.report(mpyvm_event.INFO, 0, message)
        except Exception as exc:
            print("[HaStateBoard] report failed:", exc)
            return False

    def request_sync(self):
        self.report(PROTOCOL + "|SYNC")

    def request_state(self, item):
        self.report("%s|GET|%s|%s" % (PROTOCOL, item["source"], item["entity_id"]))

    def open_reminder(self, item, old_state, new_state):
        now = ticks_ms()
        self.reminder = {"item": item, "old": old_state, "new": new_state, "entered": now, "until": ticks_add(now, REMINDER_MS)}
        self.marquee_offset = 0
        self.marquee_tick = now
        if item.get("sound"):
            self.play_sound(REMINDER_SOUND, interrupt=True)
        else:
            self.stop_sound()

    def dismiss_reminder(self):
        if self.reminder is None:
            return
        item = self.reminder["item"]
        self.reminder = None
        self.stop_sound()
        for index, candidate in enumerate(self.items):
            if candidate is item or (candidate["source"] == item["source"] and candidate["entity_id"] == item["entity_id"]):
                self.index = index
                break
        now = ticks_ms()
        self.reset_card_cycle(item, now)
        self.request_state(item)
        self.last_state_request_ms = now

    def clear_touch(self):
        if mpy_button is not None:
            try:
                mpy_button.clear()
            except Exception:
                pass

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
        self.ble.start()
        try:
            print("[HaStateBoard] BLE scan name:", maopaoBle.device_name())
        except Exception:
            pass
        pyxel.run(self.update, self.draw, fps=FPS, on_exit=self.on_exit)

    def update(self, runtime=None):
        self.ble.poll(budget_ms=2, max_messages=3)
        self.sound.update(budget_packets=SOUND_PACKETS_PER_UPDATE)
        now = ticks_ms()
        clicked = self.consume_click()
        if self.reminder is not None:
            if clicked or ticks_diff(now, self.reminder["until"]) >= 0:
                self.dismiss_reminder()
        elif clicked and self.items:
            self.advance_entity(now)
        if ticks_diff(now, self.marquee_tick) >= 180:
            self.marquee_tick = now
            self.marquee_offset += 1
        if ticks_diff(now, self.last_sync_request_ms) >= SYNC_REQUEST_MS:
            self.request_sync()
            self.last_sync_request_ms = now
        if self.items and self.reminder is None:
            self.update_card_cycle(now)
            if ticks_diff(now, self.last_state_request_ms) >= STATE_REQUEST_MS:
                self.request_state(self.items[self.index])
                self.last_state_request_ms = now
        self.ble.poll(budget_ms=1, max_messages=2)

    def item_key(self, item):
        return "%s|%s" % (item.get("source", ""), item.get("entity_id", ""))

    def state_lines(self, item):
        primary = clean_text(item.get("state"), "--", 24)
        result = [primary]
        for text in item.get("states") or []:
            value = clean_text(text, "", 48)
            if value and value.upper() != primary.upper() and value not in result:
                result.append(value)
        return result

    def reset_card_cycle(self, item, now=None):
        now = ticks_ms() if now is None else now
        self.card_item_key = self.item_key(item)
        self.card_state_index = 0
        self.card_phase = "display"
        self.card_phase_started_ms = now
        self.card_transition_from = 0
        self.card_transition_to = 0
        self.card_started_ms = now
        self.card_completed_once = False
        self.name_scroll_started_ms = now

    def advance_entity(self, now=None):
        if not self.items:
            return
        now = ticks_ms() if now is None else now
        self.index = (self.index + 1) % len(self.items)
        item = self.items[self.index]
        self.reset_card_cycle(item, now)
        self.request_state(item)
        self.last_state_request_ms = now

    def begin_next_state(self, now, lines):
        if self.card_state_index + 1 < len(lines):
            self.card_phase = "transition"
            self.card_phase_started_ms = now
            self.card_transition_from = self.card_state_index
            self.card_transition_to = self.card_state_index + 1
            return
        self.card_completed_once = True
        if ticks_diff(now, self.card_started_ms) >= CARD_ENTITY_HOLD_MS:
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
        if self.card_item_key != self.item_key(item):
            self.reset_card_cycle(item, now)
        lines = self.state_lines(item)
        if self.card_completed_once and ticks_diff(now, self.card_started_ms) >= CARD_ENTITY_HOLD_MS:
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
            pyxel.images(ICON_BANK).load_from_png(0, 0, ICON_PATH, True)
        except Exception as exc:
            print("[HaStateBoard] icon load failed:", exc)

    def ensure_audio(self):
        if self.audio_initialized:
            return True
        try:
            self.audio.init(enable_input=False, enable_output=True, with_opus_encoder=False, with_opus_decoder=True)
            self.audio.configure(output_volume=SOUND_VOLUME, input_gain=1.0)
            self.audio_initialized = True
            return True
        except Exception as exc:
            print("[HaStateBoard] audio init failed:", exc)
            return False

    def prepare_sound(self):
        return self.ensure_audio() and self.sound.preload(REMINDER_SOUND)

    def play_sound(self, path, interrupt=True):
        return self.ensure_audio() and self.sound.play(path, interrupt=interrupt)

    def stop_sound(self, player=None):
        return (player or self.sound).cancel()

    def draw(self, runtime=None):
        pyxel.cls(BLACK)
        if self.reminder is not None:
            self.draw_reminder(self.reminder)
        elif not self.items:
            self.draw_line("NO ENTITY", 5, ticks_ms(), WHITE)
        else:
            self.draw_state_card(self.items[self.index])

    def draw_state_card(self, item):
        now = ticks_ms()
        lines = self.state_lines(item)
        if self.card_phase == "transition" and len(lines) > 1:
            elapsed = max(0, ticks_diff(now, self.card_phase_started_ms))
            step = min(CARD_TRANSITION_OFFSET, (elapsed * CARD_TRANSITION_OFFSET) // CARD_TRANSITION_MS)
            old_index = min(self.card_transition_from, len(lines) - 1)
            new_index = min(self.card_transition_to, len(lines) - 1)
            self.draw_right_text(lines[old_index], STATE_TEXT_Y - step, RED)
            self.draw_right_text(lines[new_index], STATE_TEXT_Y + CARD_TRANSITION_OFFSET - step, RED)
        else:
            index = min(self.card_state_index, len(lines) - 1)
            text = lines[index]
            x = self.state_text_x(text, now)
            self.draw_right_text(text, STATE_TEXT_Y, RED, x)
        pyxel.rect(TEXT_X, 9, TEXT_WIDTH, 7, BLACK)
        self.draw_right_text(item["name"], NAME_TEXT_Y, WHITE, self.name_text_x(item["name"], now))
        pyxel.rect(ICON_X, 0, ICON_WIDTH, HEIGHT, BLACK)
        renderer = getattr(self, "draw_%s_icon" % item.get("domain", ""), None)
        (renderer or self.draw_generic_icon)(item)

    def draw_lock_icon(self, item):
        state = item.get("state", "--").upper()
        if state == "JAMMED":
            self.draw_generic_icon(item, RED)
            return
        if state in ("LOCKED", "LOCKING"):
            source_y = 0
        elif state in ("UNLOCKED", "UNLOCKING", "OPEN", "OPENING"):
            source_y = 8
        else:
            self.draw_generic_icon(item)
            return
        pyxel.blt(5, 4, ICON_BANK, 0, source_y, 10, 8, 0)

    def draw_switch_icon(self, item):
        source_x = 12 if item.get("state", "").upper() == "ON" else 20
        pyxel.blt(8, 1, ICON_BANK, source_x, 0, 7, 13, 0)

    def draw_sensor_icon(self, item):
        pyxel.blt(4, 1, ICON_BANK, 36, 1, 11, 13, 0)

    def draw_generic_icon(self, item=None, color=YELLOW):
        rows = (8, 28, 62, 127, 62, 28, 8)
        for row, bits in enumerate(rows):
            for column in range(7):
                if bits & (1 << (6 - column)):
                    pyxel.pset(4 + column, 4 + row, color)

    def draw_right_text(self, text, y, color, x=None):
        text = str(text)
        width = len(text) * 4
        if x is None:
            x = TEXT_X + max(0, (TEXT_WIDTH - width) // 2)
        pyxel.text(x, y, text, color)

    def state_text_x(self, text, now):
        width = len(str(text)) * 4
        if width <= TEXT_WIDTH:
            return TEXT_X + (TEXT_WIDTH - width) // 2
        elapsed = max(0, ticks_diff(now, self.card_phase_started_ms))
        return WIDTH - (elapsed // CARD_TEXT_STEP_MS)

    def name_text_x(self, text, now):
        width = len(str(text)) * 4
        if width <= TEXT_WIDTH:
            return TEXT_X + (TEXT_WIDTH - width) // 2
        elapsed = max(0, ticks_diff(now, self.name_scroll_started_ms))
        distance = TEXT_WIDTH + width + CARD_TEXT_GAP
        return WIDTH - ((elapsed // CARD_TEXT_STEP_MS) % distance)

    def draw_line(self, text, y, now, color):
        text = str(text)
        width = len(text) * 4
        x = (WIDTH - width) // 2 if width <= WIDTH else WIDTH - ((now // 180) % (width + WIDTH))
        pyxel.text(x, y, text, color)

    def draw_countdown(self, x, y, seconds):
        pyxel.blt(x, y, ICON_BANK, 28, 0, 7, 6, 0)
        cursor = x + 8
        for value in ((seconds % 60) // 10, seconds % 10):
            rows = DIGITS_3X5[value]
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
        remaining = min(30, (remaining_ms + 999) // 1000)
        pyxel.line(7, offset_y, 23, offset_y, WHITE)
        pyxel.line(6, offset_y + 1, 6, offset_y + 14, WHITE)
        pyxel.line(24, offset_y + 1, 24, offset_y + 14, WHITE)
        pyxel.line(7, offset_y + 15, 23, offset_y + 15, WHITE)
        pyxel.rect(7, offset_y + 1, 17, 7, WHITE)
        self.draw_countdown(8, offset_y + 1, remaining)
        panel_y = offset_y + 8
        pyxel.rect(7, panel_y, 17, 7, BLACK)
        title = "From: %s" % card["item"]["name"]
        width = len(title) * 4
        text_x = 24 - (self.marquee_offset % max(1, width + 24))
        pyxel.text(text_x, panel_y + 1, title, WHITE)
        pyxel.rect(0, panel_y, 6, 7, BLACK)
        pyxel.rect(25, panel_y, 7, 7, BLACK)
        pyxel.line(6, max(offset_y + 1, panel_y), 6, min(offset_y + 14, panel_y + 6), WHITE)
        pyxel.line(24, max(offset_y + 1, panel_y), 24, min(offset_y + 14, panel_y + 6), WHITE)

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
        try:
            self.ble.deinit()
        except Exception:
            pass
        pyxel.destroy()

def appMain():
    HaStateBoard().start()

if __name__ == "__main__":
    appMain()
