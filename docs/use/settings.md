# Settings and the config file

Every setting is in **Settings** (the gear, bottom right) and in one live file, `config/sentinel_config.json` in your Sentinel folder.

## Features

- **One page per section**, each with its own address such as `/settings/sea`. The menu on the left names every section and lists the open section's groups: pick a group to jump to it. A dot marks a section or group with a setting that needs attention, which the page also explains at the top.
- **Search all settings** finds any setting by name or description, in every section.
- **Doc links** beside a setting open its page here.
- **APPLY CHANGES** saves everything at once and updates every browser in place, with no reload. The bar at the bottom lists the settings you have changed but not applied; **DISCARD** puts them back. **NO CHANGES** means nothing was changed.
- **Dark or light**: the sun / moon button beside the search switches the Settings page between dark and light, on this device.
- **Online and off-grid settings**: a section shows only the settings for the mode its **Source Override** has picked.
- **Shared**: settings live on the Sentinel computer, so every device sees the same.
- **App Wide Connectivity Mode**: **ONLINE** or **OFF GRID** for every section; Air, Space and Sea also have a **Source Override**.
- **One mode at a time**: a section shows only the data source settings for the mode picked, and swaps them as soon as you switch. Anything chosen in the other mode is kept.
- **App Settings** ends with three groups about this computer:
  - **NAME & LOCATION**: **Machine Name** (what other Sentinels call it) and **Location**.
  - **ACCESS**: the **SDR Manager Password**, **Allowed Sentinels** and **Secure Connection (HTTPS)** ([SDR Manager](sdr-manager.md#the-other-cards), [HTTPS](../https.md)). Folded cards show their state, such as **Currently using HTTP**.
  - **BACKUP**: **Export All Settings** saves Sentinel's settings, the SDR frequencies, groups and band plan, and this machine's SDR Manager settings (while its SDR Manager runs and you are signed in) to one folder. If one file can't be read, the others are still saved and the message says why. **Sentinel Settings File** and **SDR Manager Settings File** open each file in a JSON editor, for advanced use.
- **The settings file editors** have line numbers, mark JSON errors, and **FORMAT** (or Shift+Alt+F) tidies the indenting. Tab indents; press Ctrl+M (Ctrl+Shift+M on a Mac) first to move on with Tab instead.

![Settings › App Settings: the Settings menu down the left, SEARCH SETTINGS at the top, Connectivity Mode and Alert Sound, and APPLY CHANGES at the bottom right.](../images/settings-app.png)

## Things to know

- Changes wait for **APPLY CHANGES**. Leaving the page without it throws them away.
- These act at once: **UPDATE TLE**, adding or removing a radio or SDR host, SDR Manager's stream switch, password and file actions, **DOWNLOAD**, **EXPORT ALL**.
- Choosing **App Wide Connectivity Mode** resets every **Source Override**.

## The config file

A live, two-way copy of every setting.

- Sentinel rewrites it within a second of any change.
- Save an edit and Sentinel applies it within a second or two; browsers update in place.
- An invalid file is ignored and logged (`docker compose logs app`); fix it before the next change overwrites it.
- In **Sentinel Settings File**, you can send only the keys you want to change. A nested value (such as `location`) is replaced whole.

```json
{
  "app": {
    "location": { "latitude": 51.5072, "longitude": -0.1276 },
    "connectivityMode": "offgrid"
  },
  "land": { "enabled": true, "aprsChannelHz": 144390000 },
  "sea": { "aisBoundingBoxes": [[[49.5, -11.0], [61.0, 2.5]]] }
}
```

| Key | Values |
|---|---|
| `app.connectivityMode`, `<section>.sourceOverride` | `"online"` or `"offgrid"` |
| `app.location` | `latitude` and `longitude`, both set or both empty |
| `app.mapTheme` | `"dark"` or `"light"` |
| `<section>.enabled` | `true` or `false` |
| `sea.aisBoundingBoxes` | Boxes of `[[south, west], [north, east]]` |
| `sea.aisSdrRadioId`, `sdr.aprs_radio_id`, `air.offgridSdrSource` | A radio `id` from `sdr.radios`, or `null` |
| `sdr.radios` | The radio list; sending it replaces the whole list |

The full defaults are in `backend/default_config.json`.

## Not in the file

- The AISStream key (set it on each Sentinel).
- Saved frequencies, groups, ranges, band plan and satellite frequencies: each has its own JSON editor in Settings.
- `.env` settings: see [Environment variables](../configuration.md).

## Copy settings to another Sentinel

**EXPORT ALL** on the first, then on the second paste `sentinel_config.json` into **Sentinel Settings File** and **APPLY CHANGES** (or replace its file).
