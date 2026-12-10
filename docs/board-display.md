# Extend the PixelMug state board

This guide is for developers who want to extend the board's display rules. Edit [common/board-display.json](../common/board-display.json) to choose which entities and attributes are available in the WebApp and what text and icons PixelMug shows for them.

## Choose eligible entities

- Keys under `domains` are the part of a Home Assistant entity ID before the dot. For example, `light.living_room` belongs to `light` and `sensor.room_temperature` belongs to `sensor`.
- `enabled: true` makes entities in that domain available. Before adding a domain rule, check that Home Assistant provides that domain, then add it under `domains`. Set `enabled` to `false` to exclude the domain.
- `deviceClasses` is an optional allowlist. Under `sensor`, for example, use `temperature` for temperature sensors or `data_rate` for network throughput sensors. Omitting the field allows all device classes in that domain. The Bot also filters out hidden entities, diagnostic entities, and entities from the `backup` and `hassio` platforms.
- These rules apply by domain and device class. To display just the living room light, for example, select that entity under **State board** in the WebApp and save the configuration.

## Define the text shown on PixelMug

For each domain, `fields` lists the values PixelMug cycles through in array order. Put the most useful fields first. If a domain has no `fields` entry, it uses the root `defaultFields`, which currently contains only `state`.

| Field | Purpose |
|---|---|
| `path` | `state` reads the main Home Assistant state and is always included when listed. Use `attributes.<attribute_name>` to read a state attribute. Check its exact name in Home Assistant under **Developer tools → States**. |
| `label` | The name next to the attribute checkbox in the WebApp. You can provide `zh-CN` and `en-US`. It falls back to English, then to the field name. |
| `alwaysShow` | Set to `true` to display the attribute whenever the entity is shown and the attribute is available. The WebApp skips the checkbox for that attribute. |
| `whenState` | Shows the field only when the main state matches the given value. For example, show a light's brightness only when it is `on`. |
| `valueMap` | Maps a state or attribute value to short text, for example `"off": "DARK"`. Unmapped values use the field's format or the original value. |
| `valueMapByDeviceClass` | Looks up the device class first and gives that mapping priority. For example, a `binary_sensor` with device class `window` maps `on` to `OPEN`. |
| `format` | Selects one of the formats below. If omitted, the original value is used. Unmapped main states typically appear in uppercase. |
| `prefix` | Adds a short prefix to the text shown on PixelMug, for example `SET 24C`. |
| `unitAttribute` | With `temperature`, names the attribute that stores the temperature unit, such as `temperature_unit` on a weather entity. If omitted, it uses the Home Assistant temperature unit setting. |

| `format` | Example output |
|---|---|
| `measurement` | Appends the Home Assistant unit to the main state of a numeric sensor or similar entity. Uses the display precision when available, for example `12.35KiB/s`. |
| `temperature` | Appends the temperature unit, for example `24C` or `75F`. |
| `percent` | Rounds a percentage to a whole number, for example `45%`. |
| `brightnessPercent` | Converts brightness from 0–255 to a percentage. For example, 128 becomes `50%`. |
| `kelvin` | Appends `K`, for example `3200K`. |

Use the following object as `domains.light` to display `LIT` or `DARK` on PixelMug and offer a **Brightness** checkbox in the WebApp. When selected, the board includes brightness in the rotation while the light is on.

```json
{
  "enabled": true,
  "icon": {
    "default": "light",
    "byState": { "on": "light-on", "off": "light-off" }
  },
  "fields": [
    { "path": "state", "valueMap": { "on": "LIT", "off": "DARK" } },
    {
      "path": "attributes.brightness",
      "label": { "zh-CN": "\u4eae\u5ea6", "en-US": "Brightness" },
      "format": "brightnessPercent",
      "whenState": "on"
    }
  ]
}
```

This example covers state and brightness. To keep the current color temperature option, edit only `valueMap` in the existing rule.

## Edit PixelMug icons

The icon atlas is [mpy/assets/board-icons.png](../mpy/assets/board-icons.png). The PNG is 256 × 256 pixels. Each icon occupies an 8 × 16 pixel cell. There are 32 cells per row and 512 cells in total. Numbering starts at 0 in the upper-left corner and proceeds across each row. Compute the upper-left coordinates of slot `n` as follows.

```text
x = (n % 32) × 8
y = floor(n / 32) × 16
```

1. Look up the icon key and slot number in `iconAtlas.slots`. To replace an icon, draw in its existing cell. To add an icon, choose an unused slot, such as slot 80 at `(128, 32)`, and add a key to `slots`, for example `"custom-light": 80`.
2. Reference that key in the domain's `icon` rule. The Bot tries `byState`, `byDeviceClass`, `default`, then `iconAtlas.fallback`. For `byState`, use the original Home Assistant value as the key. For example, use `on` even if the board displays `LIT`.
3. Keep the atlas dimensions and cell positions. Draw within the 8 × 16 pixel cell. Slot 0 also appears on the startup screen, so replacing it changes that screen too.

The left 8 × 16 pixels show the icon. The upper right cycles through states and attributes, with longer text scrolling horizontally. The lower right shows the mug name entered in the WebApp. It supports up to five characters using English letters, digits, or hyphens. The WebApp entity list gets its own icons from [boardEntityIcon.js](../webapp/src/boardEntityIcon.js).

After editing the JSON, rebuild the WebApp and restart the Bot. Reopen the dashboard, reselect the fields, and save the configuration. If you changed the PNG, also rebuild and reinstall the PixelMug app to see the new artwork.
