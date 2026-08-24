import json
import time

import micropyxel as pyxel
import mpy_message
import mpyvm_event


WIDTH = 32
HEIGHT = 16
FONT_WIDTH = 4
TEXT_COLOR = 7
EVENT_COLOR = 10
BACKGROUND_COLOR = 0
FPS = 30
PROTOCOL = "HAD1"
STORE_PATH = "ha_dashboard_entities.json"
CAROUSEL_MS = 5000
STATE_REQUEST_MS = 5000
SYNC_REQUEST_MS = 30000
EVENT_DISPLAY_MS = 5000


def ticks_ms():
    return time.ticks_ms()


def ticks_diff(a, b):
    return time.ticks_diff(a, b)


def ticks_add(value, delta):
    return time.ticks_add(value, delta)


class HaStateBoard:
    def __init__(self):
        self.items = self.load_items()
        self.index = 0
        self.event = None
        self.event_until = 0
        self.last_carousel_ms = ticks_ms()
        self.last_state_request_ms = ticks_add(self.last_carousel_ms, -STATE_REQUEST_MS)
        self.last_sync_request_ms = ticks_add(self.last_carousel_ms, -SYNC_REQUEST_MS)
        pyxel.init()
        mpy_message.onMessage(self.on_message)
        pyxel.run(self.update, self.draw, fps=FPS, on_exit=self.on_exit)

    def load_items(self):
        try:
            with open(STORE_PATH, "r") as stream:
                raw = json.load(stream)
            items = []
            for item in raw if isinstance(raw, list) else []:
                if isinstance(item, dict) and item.get("source") and item.get("entity_id"):
                    items.append({
                        "source": str(item["source"]),
                        "entity_id": str(item["entity_id"]),
                        "state": str(item.get("state") or "--"),
                    })
            return items
        except Exception:
            return []

    def save_items(self):
        try:
            with open(STORE_PATH, "w") as stream:
                json.dump(self.items, stream)
        except Exception as exc:
            print("[HaStateBoard] save failed:", exc)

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
        elif command == "STATE" and len(parts) == 5:
            is_new = self.find_item(parts[2], parts[3]) is None
            item = self.ensure_item(parts[2], parts[3])
            # State text is domain-neutral: switches use ON/OFF while locks use
            # LOCKED/UNLOCKED and the other native HA lock states.
            item["state"] = parts[4]
            if is_new:
                self.save_items()
        elif command == "EVENT" and len(parts) == 6:
            if self.find_item(parts[2], parts[3]) is None:
                return
            self.event = {
                "entity_id": parts[3],
                "transition": "%s->%s" % (parts[4], parts[5]),
            }
            self.event_until = ticks_add(ticks_ms(), EVENT_DISPLAY_MS)

    def ensure_item(self, source, entity_id):
        item = self.find_item(source, entity_id)
        if item is None:
            item = {"source": source, "entity_id": entity_id, "state": "--"}
            self.items.append(item)
        return item

    def find_item(self, source, entity_id):
        for item in self.items:
            if item["source"] == source and item["entity_id"] == entity_id:
                return item
        return None

    def remove_item(self, source, entity_id):
        self.items = [item for item in self.items if not (item["source"] == source and item["entity_id"] == entity_id)]
        if self.index >= len(self.items):
            self.index = 0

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

    def update(self, runtime):
        now = ticks_ms()
        if self.event is not None and ticks_diff(now, self.event_until) >= 0:
            self.event = None
        if ticks_diff(now, self.last_sync_request_ms) >= SYNC_REQUEST_MS:
            self.request_sync()
            self.last_sync_request_ms = now
        if not self.items:
            return
        if ticks_diff(now, self.last_carousel_ms) >= CAROUSEL_MS:
            self.index = (self.index + 1) % len(self.items)
            self.last_carousel_ms = now
            self.last_state_request_ms = ticks_add(now, -STATE_REQUEST_MS)
        if ticks_diff(now, self.last_state_request_ms) >= STATE_REQUEST_MS:
            self.request_state(self.items[self.index])
            self.last_state_request_ms = now

    def draw(self, runtime):
        pyxel.cls(BACKGROUND_COLOR)
        now = ticks_ms()
        if self.event is not None:
            self.draw_line(self.event["entity_id"], 0, now, EVENT_COLOR)
            self.draw_line("event: " + self.event["transition"], 8, now, EVENT_COLOR)
            return
        if not self.items:
            self.draw_line("NO ENTITY", 4, now, TEXT_COLOR)
            return
        item = self.items[self.index]
        self.draw_line(item["entity_id"], 0, now, TEXT_COLOR)
        self.draw_line(item["state"], 8, now, TEXT_COLOR)

    def draw_line(self, text, y, now, color):
        text = str(text)
        text_width = len(text) * FONT_WIDTH
        if text_width <= WIDTH:
            x = (WIDTH - text_width) // 2
        else:
            travel = text_width + WIDTH
            x = WIDTH - ((now // 180) % travel)
        pyxel.text(x, y, text, color)

    def on_exit(self, runtime, reason, exc):
        mpy_message.onMessage(None)
        pyxel.destroy()


HaStateBoard()
