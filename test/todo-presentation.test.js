import test from "node:test";
import assert from "node:assert/strict";
import { extractTodoItems, formatTodoDue, todoItemCompleted } from "../webapp/src/ha-ui/todoPresentation.js";
import { entitySecondaryInfo, resolveEntityAppearance } from "../webapp/src/ha-ui/entityAppearance.js";

test("todo item response supports the current HA service response shape", () => {
  const items = [{ uid: "one", summary: "Review dashboard", status: "needs_action" }];
  assert.deepEqual(extractTodoItems({ response: { "todo.tasks": { items } } }, "todo.tasks"), items);
  assert.deepEqual(extractTodoItems({ "todo.tasks": { items } }, "todo.tasks"), items);
});

test("todo items expose completion and friendly due dates", () => {
  assert.equal(todoItemCompleted({ status: "completed" }), true);
  assert.equal(todoItemCompleted({ status: "needs_action" }), false);
  assert.equal(formatTodoDue({ due: "2026-08-16" }, "en-US", new Date(2026, 7, 15)), "Tomorrow");
});

test("todo tile displays its incomplete count without treating it as a translated state", () => {
  const entity = { domain: "todo", state: "4", available: true, capabilities: { items: { supported: true, incomplete: 4 } } };
  assert.equal(entitySecondaryInfo(entity, () => "state.4", () => "state.4"), "4");
  assert.deepEqual(resolveEntityAppearance({}, entity), { icon: "mdi:clipboard-list", active: false, unavailable: false, color: "#4b86b4" });
});
