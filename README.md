# PROject v4.7 — Project Panel for After Effects

A replacement project panel for Adobe After Effects with thumbnail previews, drag-and-drop, folder navigation, and more.

---

## Installation — Windows

### Step 1: Enable Unsigned Extensions

After Effects requires a registry key to load custom panels. Open **Command Prompt** (search "cmd" in the Start menu) and paste this command:

```
reg add HKCU\Software\Adobe\CSXS.11 /v PlayerDebugMode /t REG_SZ /d 1 /f
```

You should see "The operation completed successfully." This only needs to be done once.

> **What this does:** It tells After Effects to allow loading of unsigned CEP extensions. Without it, AE will silently refuse to load PROject. The key is stored at `HKEY_CURRENT_USER\Software\Adobe\CSXS.11` and does not affect any other applications.

> **If you're on an older AE version**, the CSXS number may differ. Use `CSXS.10` for AE 2022, `CSXS.9` for AE 2021.

### Step 2: Copy the Extension

Copy the entire `PROject` folder to:

```
C:\Users\<YourUsername>\AppData\Roaming\Adobe\CEP\extensions\
```

The `AppData` folder is hidden by default. You can paste the path directly into File Explorer's address bar, replacing `<YourUsername>` with your Windows username.

The final path should look like:
```
C:\Users\<YourUsername>\AppData\Roaming\Adobe\CEP\extensions\PROject\
```

The folder structure inside `PROject` must look like this — AE will silently ignore the extension if `manifest.xml` is not inside a `CSXS` subfolder:
```
PROject\
├── CSXS\
│   └── manifest.xml
├── index.html
├── hostPB.jsx
└── ...
```

> **Important:** if you have any older copies or prototypes of this panel in the `extensions` folder (under any name), delete them first. A stale extension can load in place of the current one and make it look like your changes disappeared.

### Step 3: Restart After Effects

Close After Effects completely and reopen it. PROject will appear under **Window → Extensions → PROject**.

---

## Installation — Mac

### Step 1: Enable Unsigned Extensions

Open **Terminal** (Applications → Utilities → Terminal) and paste this command:

```
defaults write com.adobe.CSXS.11 PlayerDebugMode 1
```

Press Enter. No confirmation message is shown — this is normal. This only needs to be done once.

> **If you're on an older AE version**, change the number: use `CSXS.10` for AE 2022, `CSXS.9` for AE 2021.

### Step 2: Copy the Extension

Copy the entire `PROject` folder to:

```
~/Library/Application Support/Adobe/CEP/extensions/
```

The Library folder is hidden by default. In Finder, hold the **Option** key and click **Go** in the menu bar — "Library" will appear in the dropdown. Navigate to `Application Support → Adobe → CEP → extensions` and paste the `PROject` folder there.

The folder structure inside `PROject` must match the layout shown in the Windows instructions above (`manifest.xml` inside a `CSXS` subfolder), and any older copies of the panel should be removed from `extensions` first.

### Step 3: Restart After Effects

Close After Effects completely and reopen it. PROject will appear under **Window → Extensions → PROject**.

---

## Features

### Thumbnail Grid

- Visual thumbnail previews for all project items — images, videos, compositions, solids, and audio files
- Video scrubbing on hover — move your mouse across video thumbnails to scrub through the footage
- Audio waveform display with hover playback (plays after a 1-second delay)
- Adjustable thumbnail size via the slider in the bottom-right corner
- Folder cards show a preview of the first image or video inside them

### Thumbnail Rendering (EXR / Compositions)

- Optionally render preview thumbnails for compositions and EXR/image sequences
- Controlled via Settings — disabled by default to keep project load times fast
- Rendered thumbnails are cached to disk and reused across sessions
- Automatically skips empty compositions and audio-only compositions
- Failed renders are retried once before being skipped
- Clear the thumbnail cache from Settings at any time

### Folder Navigation

- Double-click folders to navigate into them
- **Root** chip appears when inside a folder — click to return to the root level
- Folder dropdown button shows the full folder tree with cascading submenus on hover
- Folder chips in the toolbar for quick navigation between folders
- Up-level card appears inside folders to go back one level

### Filtering and Search

- Type filter chips: All, IMG, VIDEO, AUDIO, COMP, Solids
- Badges show actual file extensions (JPG, PNG, MP4, EXR, WAV, etc.)
- Search bar searches across all folders regardless of current location
- Sort by name, type, or date

### Selection

- Click to select
- Ctrl+Click for multi-select (Cmd+Click on Mac)
- Shift+Click for range select
- Rubber band drag selection on blank space
- Shift+drag for additive rubber band selection
- Ctrl+A to select all visible items
- Click blank space to deselect all

### Drag and Drop

- Drag items onto folder cards to move them into that folder
- Drag items outside the panel to add them to the active composition at the playhead position

### Adding to Compositions

- **+ Comp** button adds selected items to the active comp (all stacked at the playhead)
- **+ Sequential** button adds selected items one after another on the timeline
- Right-click context menu option for sequential add as well

### Right-Click Context Menu (on items)

- Open in Viewer
- Add to Composition / Add Sequential to Timeline
- Create Comp from Selection
- Rename (also F2)
- Label Color picker (0–16 colors)
- Move to Folder (with full folder submenu including Root)
- Interpret Footage (Alpha mode, Field separation, Conform frame rate)
- Set Proxy / Remove Proxy
- Reload Footage / Replace Footage
- Composition Settings (for comps)
- Add to Render Queue (for comps)
- Reveal in Explorer / Finder
- Delete (also Delete key)

### Right-Click Context Menu (on blank space)

- New Composition
- New Folder
- New Solid
- Import File
- Import Multiple Files
- Project Settings

### Inline Rename

- Press F2 or click on a selected item's name to rename it
- Press Enter to confirm, Escape to cancel
- New folders are created with inline rename active immediately

### Double-Click Actions

- Double-click a folder to navigate into it
- Double-click a footage item to open it in the viewer
- Double-click blank space to open the Import File dialog

### Project Settings Bar

- Bit depth selector (8 / 16 / 32 bpc) — click to change
- Color working space display — click to open Project Settings
- Linear blending display — click to open Project Settings
- Quick access to + Folder and + Comp buttons

### PROject Settings

- **Folder Structure Presets** — save your current folder structure as a named preset, set one as the default, and apply presets to new projects. Default presets are automatically applied when opening an empty project.
- **Default Import Path** — set the starting directory for File → Import dialogs
- **Override with last import path** — use AE's native behavior of remembering the last import location
- **Thumbnail Rendering** — separate checkboxes to enable/disable comp and EXR thumbnail rendering on project open
- **Clear Thumbnail Cache** — delete all cached thumbnail files

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| F2 | Rename selected item |
| Delete | Delete selected item(s) |
| F5 | Refresh project scan |
| Ctrl+A | Select all visible items |
| Escape | Close menu or dialog |

### Automatic Sync

- Detects project changes in real time (undo/redo, imports, deletions)
- Automatically refreshes when switching between projects
- Background sync — no loading overlay for routine updates

---

## Requirements

- Adobe After Effects 2024 or later (AE 2026 recommended)
- Windows 10/11 or macOS 12+
- Thumbnail rendering for comps/EXR requires AE 2024+

---

## Troubleshooting

**Panel doesn't appear in Window → Extensions:**
Make sure the registry key (Windows) or defaults command (Mac) was run correctly, and that After Effects was fully restarted afterward. Also verify `manifest.xml` is at `PROject/CSXS/manifest.xml` — AE silently ignores extensions with the manifest at the folder root.

**An old version of the panel loads (wrong name or outdated look):**
Another copy of the extension is installed. Check the `extensions` folder for older versions or prototypes of this panel (they may be under a different folder name), delete everything except the current `PROject` folder, and restart After Effects.

**Panel shows "Running outside After Effects":**
The extension files may be in the wrong location. Verify the folder structure is `extensions/PROject/index.html` (not `extensions/PROject/PROject/index.html`).

**Thumbnails are black or missing:**
Open Settings and click "Clear Thumbnail Cache", then refresh. If EXR thumbnails appear dark, enable thumbnail rendering in Settings.

**Panel is slow to open on large projects:**
Disable thumbnail rendering for Compositions and EXR in Settings. Thumbnails will show placeholder icons instead of previews but the panel will load instantly.
