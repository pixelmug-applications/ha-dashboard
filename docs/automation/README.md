# PixelMug automation examples

| Example | Trigger | PixelMug behavior |
|---|---|---|
| [Fan stops](fan_stopped.yaml) | The fan changes from `on` to `off` | Shows a reminder with no confirmation required |
| [Window open too long](window_open_too_long.yaml) | A window stays open for 5 minutes | Shows a silent reminder with no confirmation required |
| [Door unlocks](lock_unlocked.yaml) | The lock enters the `unlocked` state | Shows a reminder with no confirmation required |
| [Tap to turn on a reading light after sunset](reading_light_after_tap.yaml) | 15 minutes after sunset, someone is home and the reading light is off | Turns on the reading light after a tap, with a 30-second timeout |
| [Confirm a scene when laundry finishes](laundry_done_confirm_scene.yaml) | The washing machine changes from running to finished | Activates the chosen scene after a tap, with a 30-second timeout |

## Use an example in Home Assistant

1. Under **Settings → Automations & scenes**, create an empty automation. Open the menu in the upper-right corner, choose **Edit in YAML**, and paste the full contents of an example.
2. Replace the sample `entity_id` values with your own. The washing machine's states depend on its integration. Check the actual values in **Developer tools → States**, then replace `running` and `finished`. Replace `scene.laundry_ready` in the confirmation action with your own scene.
3. Save the automation and add the `PixelMug` label to its entity. Open the same home in HA Dashboard, select the automation under **Reminders**, and save the configuration.
4. Trigger an actual state change. For reminders that require confirmation, test both tapping and letting the reminder time out. Check that the corresponding action runs only after a tap.

To trigger when the door actually opens, first check whether the lock entity exposes an `open` state. If it does, change `to: "unlocked"` to `to: "open"` in the lock example.

The reading light example uses the number of people in `zone.home` to determine whether anyone is home. Set up people and location tracking in Home Assistant first. Replace `switch.reading_lamp_plug` in both the condition and the action with the entity for the plug that controls the reading light. If the light itself has a `light.*` entity, use that entity ID in both places and call `light.turn_on`. [Home Assistant zone documentation](https://www.home-assistant.io/integrations/zone/)

Each file uses the automation editor's YAML format for a single automation. You can also create an automation from the [actionable notification blueprint](../blueprints/automation/pixelmug/actionable_notification.yaml). [Home Assistant YAML automation documentation](https://www.home-assistant.io/docs/automation/yaml/)

## Custom reminders

- Fire a `pixelmug_notify` event with `automation_entity_id` and a `notification_id` for each run. The examples use `this.entity_id` and `context.id` for these values.
- Set `requires_ack: false` for a reminder that needs no confirmation. Set it to `true` or omit it to require confirmation. You can also supply a short `title`, a boolean `sound` setting, and `ttl_seconds` for the display duration. The maximum display duration is 300 seconds.
- When the user taps to confirm, the Bot fires `pixelmug_notification_ack` with the original two IDs. Match both when waiting for confirmation, and use the same timeout in Home Assistant as the display duration. If the Bot restarts, automations that are still waiting follow their Home Assistant timeout behavior.
