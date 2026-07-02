/*  hostPB.jsx  —  ExtendScript host for Project Browser v2.0
 *  Loaded at runtime via File.open/read/eval to avoid AE caching.
 *  ES3 — no let/const, no JSON native, no arrow functions.
 *
 *  Every public function returns a JSON string for CSInterface.evalScript callback.
 */

// ─── JSON polyfill (ES3) ───────────────────────────────────────────────────
if (typeof JSON === "undefined") {
    JSON = {};
}
if (typeof JSON.stringify !== "function") {
    JSON.stringify = function (v) {
        if (v === null) return "null";
        if (v === undefined) return undefined;
        var t = typeof v;
        if (t === "number" || t === "boolean") return String(v);
        if (t === "string") return '"' + v.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t") + '"';
        if (v instanceof Array) {
            var a = [];
            for (var i = 0; i < v.length; i++) {
                var s = JSON.stringify(v[i]);
                a.push(s === undefined ? "null" : s);
            }
            return "[" + a.join(",") + "]";
        }
        if (t === "object") {
            var p = [];
            for (var k in v) {
                if (v.hasOwnProperty(k)) {
                    var sv = JSON.stringify(v[k]);
                    if (sv !== undefined) {
                        p.push(JSON.stringify(k) + ":" + sv);
                    }
                }
            }
            return "{" + p.join(",") + "}";
        }
        return undefined;
    };
}
if (typeof JSON.parse !== "function") {
    JSON.parse = function (s) {
        return eval("(" + s + ")");
    };
}

// ─── Helpers ───────────────────────────────────────────────────────────────
function _ok(data) {
    return JSON.stringify({ ok: true, data: data });
}
function _err(msg) {
    return JSON.stringify({ ok: false, error: String(msg) });
}

function _getItemById(id) {
    var proj = app.project;
    for (var i = 1; i <= proj.numItems; i++) {
        if (proj.item(i).id === id) return proj.item(i);
    }
    return null;
}

function _formatDuration(sec) {
    if (sec <= 0) return "";
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    var f = Math.round((sec % 1) * 100);
    if (m > 0) return m + ":" + (s < 10 ? "0" : "") + s;
    return s + "." + (f < 10 ? "0" : "") + f + "s";
}

function _isAudioOnly(item) {
    if (!(item instanceof FootageItem)) return false;
    if (item.mainSource instanceof SolidSource) return false;
    if (item.width === 0 && item.height === 0) return true;
    var n = item.name.toLowerCase();
    var audioExts = [".wav", ".mp3", ".aif", ".aiff", ".m4a", ".ogg", ".flac", ".wma", ".aac"];
    for (var i = 0; i < audioExts.length; i++) {
        if (n.indexOf(audioExts[i]) === n.length - audioExts[i].length) return true;
    }
    return false;
}

function _isSolid(item) {
    if (!(item instanceof FootageItem)) return false;
    return (item.mainSource instanceof SolidSource);
}

// ─── Core: Scan Project ────────────────────────────────────────────────────
function pbScanProject() {
    try {
        var proj = app.project;
        if (!proj) return _err("No project open");

        var items = [];
        var folders = [];

        for (var i = 1; i <= proj.numItems; i++) {
            var it = proj.item(i);
            var entry = {
                id: it.id,
                name: it.name,
                label: it.label,
                parentId: it.parentFolder ? it.parentFolder.id : 0,
                comment: it.comment || ""
            };

            if (it instanceof FolderItem) {
                entry.type = "folder";
                entry.numItems = it.numItems;
                folders.push(entry);
            } else if (it instanceof CompItem) {
                entry.type = "comp";
                entry.width = it.width;
                entry.height = it.height;
                entry.pixelAspect = it.pixelAspect;
                entry.frameRate = it.frameRate;
                entry.duration = it.duration;
                entry.durationStr = _formatDuration(it.duration);
                entry.numLayers = it.numLayers;
                entry.bgColor = [
                    Math.round(it.bgColor[0] * 255),
                    Math.round(it.bgColor[1] * 255),
                    Math.round(it.bgColor[2] * 255)
                ];
                items.push(entry);
            } else if (it instanceof FootageItem) {
                if (_isSolid(it)) {
                    entry.type = "solid";
                    entry.width = it.width;
                    entry.height = it.height;
                    var sc = it.mainSource.color;
                    entry.solidColor = [
                        Math.round(sc[0] * 255),
                        Math.round(sc[1] * 255),
                        Math.round(sc[2] * 255)
                    ];
                } else if (_isAudioOnly(it)) {
                    entry.type = "audio";
                    entry.duration = it.duration;
                    entry.durationStr = _formatDuration(it.duration);
                    if (it.mainSource instanceof FileSource) {
                        entry.file = it.mainSource.file.fsName;
                    }
                } else {
                    // Image or video footage
                    entry.width = it.width;
                    entry.height = it.height;
                    entry.pixelAspect = it.pixelAspect;
                    entry.duration = it.duration;
                    entry.durationStr = _formatDuration(it.duration);
                    entry.hasVideo = it.hasVideo;
                    entry.hasAudio = it.hasAudio;
                    entry.frameRate = it.frameRate;

                    if (it.mainSource instanceof FileSource) {
                        entry.file = it.mainSource.file.fsName;
                        entry.isStill = (it.mainSource.isStill === true);
                        // Determine type from file + properties
                        if (it.mainSource.isStill) {
                            entry.type = "image";
                        } else {
                            entry.type = "video";
                        }
                    } else {
                        entry.type = "footage";
                    }

                    // Interpret footage info
                    try {
                        entry.alphaMode = String(it.mainSource.alphaMode);
                        entry.invertAlpha = it.mainSource.invertAlpha;
                        entry.fieldSep = String(it.mainSource.fieldSeparationType);
                        entry.conformFrameRate = it.mainSource.conformFrameRate;
                    } catch (e) { /* some sources don't support these */ }

                    // Proxy info
                    try {
                        entry.proxySource = (it.proxySource !== null && it.proxySource !== it.mainSource);
                        if (entry.proxySource && it.proxySource instanceof FileSource) {
                            entry.proxyFile = it.proxySource.file.fsName;
                        }
                    } catch (e2) { }
                }

                items.push(entry);
            }
        }

        return _ok({
            projectName: proj.file ? proj.file.name : "(Untitled)",
            projectPath: proj.file ? proj.file.fsName : "",
            items: items,
            folders: folders,
            usedCount: items.length - _countUnused(items),
            totalCount: items.length
        });
    } catch (ex) {
        return _err("pbScanProject: " + ex.toString());
    }
}

function _countUnused(items) {
    var count = 0;
    for (var i = 0; i < items.length; i++) {
        var it = _getItemById(items[i].id);
        if (it && it.usedIn && it.usedIn.length === 0) count++;
    }
    return count;
}

// ─── Item Operations ───────────────────────────────────────────────────────

function pbSelectItem(id) {
    try {
        var it = _getItemById(id);
        if (!it) return _err("Item not found: " + id);
        // Just select, don't open — avoids slowdown from native panel sync
        it.selected = true;
        return _ok({ id: id, name: it.name });
    } catch (ex) {
        return _err("pbSelectItem: " + ex.toString());
    }
}

function pbDeselectAll() {
    try {
        var proj = app.project;
        for (var i = 1; i <= proj.numItems; i++) {
            proj.item(i).selected = false;
        }
        return _ok(true);
    } catch (ex) {
        return _err("pbDeselectAll: " + ex.toString());
    }
}

function pbDeleteItem(id) {
    try {
        var it = _getItemById(id);
        if (!it) return _err("Item not found: " + id);
        var name = it.name;
        app.beginUndoGroup("Delete " + name);
        it.remove();
        app.endUndoGroup();
        return _ok({ removed: name });
    } catch (ex) {
        return _err("pbDeleteItem: " + ex.toString());
    }
}

function pbRevealInFinder(id) {
    try {
        var it = _getItemById(id);
        if (!it) return _err("Item not found");
        if (!(it instanceof FootageItem) || !(it.mainSource instanceof FileSource)) {
            return _err("No file source for this item");
        }
        var f = it.mainSource.file;
        // On Windows, use explorer /select
        if ($.os.indexOf("Win") !== -1) {
            system.callSystem('explorer /select,"' + f.fsName + '"');
        } else {
            system.callSystem('open -R "' + f.fsName + '"');
        }
        return _ok({ revealed: f.fsName });
    } catch (ex) {
        return _err("pbRevealInFinder: " + ex.toString());
    }
}

function pbOpenInViewer(id) {
    try {
        var it = _getItemById(id);
        if (!it) return _err("Item not found");
        if (it instanceof FootageItem) {
            it.openInViewer();
        } else if (it instanceof CompItem) {
            it.openInViewer();
        }
        return _ok({ opened: it.name });
    } catch (ex) {
        return _err("pbOpenInViewer: " + ex.toString());
    }
}

// ─── Rename ────────────────────────────────────────────────────────────────
function pbRenameItem(id, newName) {
    try {
        var it = _getItemById(id);
        if (!it) return _err("Item not found: " + id);
        var old = it.name;
        app.beginUndoGroup("Rename " + old);
        it.name = newName;
        app.endUndoGroup();
        return _ok({ id: id, oldName: old, newName: it.name });
    } catch (ex) {
        return _err("pbRenameItem: " + ex.toString());
    }
}

// ─── Label Color ───────────────────────────────────────────────────────────
function pbSetLabel(id, labelIndex) {
    try {
        var it = _getItemById(id);
        if (!it) return _err("Item not found: " + id);
        app.beginUndoGroup("Set Label");
        it.label = parseInt(labelIndex, 10);
        app.endUndoGroup();
        return _ok({ id: id, label: it.label });
    } catch (ex) {
        return _err("pbSetLabel: " + ex.toString());
    }
}

// ─── Move to Folder ────────────────────────────────────────────────────────
function pbMoveToFolder(itemId, folderId) {
    try {
        var id = parseInt(itemId, 10);
        var fid = parseInt(folderId, 10);
        var it = _getItemById(id);
        if (!it) return _err("Item not found: " + id);
        var folder = _getItemById(fid);
        if (!folder || !(folder instanceof FolderItem)) return _err("Folder not found: " + fid);

        var oldParent = it.parentFolder ? it.parentFolder.name : "Root";
        app.beginUndoGroup("Move " + it.name + " to " + folder.name);
        it.parentFolder = folder;
        app.endUndoGroup();

        return _ok({ id: id, name: it.name, oldParent: oldParent, newParent: folder.name, newParentId: it.parentFolder.id });
    } catch (ex) {
        return _err("pbMoveToFolder: " + ex.toString());
    }
}

function pbMoveToRoot(itemId) {
    try {
        var id = parseInt(itemId, 10);
        var it = _getItemById(id);
        if (!it) return _err("Item not found: " + id);

        app.beginUndoGroup("Move " + it.name + " to Root");
        it.parentFolder = app.project.rootFolder;
        app.endUndoGroup();

        return _ok({ id: id, newParent: "Root" });
    } catch (ex) {
        return _err("pbMoveToRoot: " + ex.toString());
    }
}

// ─── Create Folder ─────────────────────────────────────────────────────────
function pbCreateFolder(name, parentId) {
    try {
        var folder = app.project.items.addFolder(name);
        if (parentId && parentId > 0) {
            var parent = _getItemById(parentId);
            if (parent && parent instanceof FolderItem) {
                folder.parentFolder = parent;
            }
        }
        return _ok({ id: folder.id, name: folder.name });
    } catch (ex) {
        return _err("pbCreateFolder: " + ex.toString());
    }
}

// ─── Create Comp ───────────────────────────────────────────────────────────
function pbCreateComp(name, width, height, pixelAspect, duration, frameRate) {
    try {
        var comp = app.project.items.addComp(
            name,
            parseInt(width, 10),
            parseInt(height, 10),
            parseFloat(pixelAspect),
            parseFloat(duration),
            parseFloat(frameRate)
        );
        return _ok({ id: comp.id, name: comp.name });
    } catch (ex) {
        return _err("pbCreateComp: " + ex.toString());
    }
}

function pbCreateCompFromSelection(id) {
    try {
        var it = _getItemById(id);
        if (!it) return _err("Item not found");
        if (!(it instanceof FootageItem)) return _err("Not a footage item");

        app.beginUndoGroup("Create Comp from Selection");

        var comp = app.project.items.addComp(
            it.name,
            it.width,
            it.height,
            it.pixelAspect,
            it.duration > 0 ? it.duration : 10,
            it.frameRate > 0 ? it.frameRate : 29.97
        );
        comp.layers.add(it);

        // Place comp in same folder as the source item
        if (it.parentFolder) {
            comp.parentFolder = it.parentFolder;
        }

        // Open the new comp in the viewer
        comp.openInViewer();

        app.endUndoGroup();
        return _ok({ id: comp.id, name: comp.name });
    } catch (ex) {
        try { app.endUndoGroup(); } catch(e2) {}
        return _err("pbCreateCompFromSelection: " + ex.toString());
    }
}

// ─── Add to Active Comp ────────────────────────────────────────────────────
function pbAddToComp(id) {
    try {
        var it = _getItemById(id);
        if (!it) return _err("Item not found");
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return _err("No active composition");
        app.beginUndoGroup("Add to Comp");
        var layer = comp.layers.add(it);
        layer.startTime = comp.time;
        app.endUndoGroup();
        return _ok({ added: it.name, toComp: comp.name });
    } catch (ex) {
        return _err("pbAddToComp: " + ex.toString());
    }
}

// ─── Replace in Comp ───────────────────────────────────────────────────────
function pbReplaceSelectedLayer(newItemId) {
    try {
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return _err("No active composition");
        var newIt = _getItemById(newItemId);
        if (!newIt) return _err("New item not found");

        var replaced = false;
        for (var i = 1; i <= comp.numLayers; i++) {
            if (comp.layer(i).selected) {
                comp.layer(i).replaceSource(newIt, false);
                replaced = true;
                break;
            }
        }
        if (!replaced) return _err("No layer selected in active comp");
        return _ok({ replaced: true });
    } catch (ex) {
        return _err("pbReplaceSelectedLayer: " + ex.toString());
    }
}

// ─── Interpret Footage ─────────────────────────────────────────────────────
function pbSetAlphaMode(id, mode) {
    // mode: "IGNORE" | "STRAIGHT" | "PREMULTIPLIED"
    try {
        var it = _getItemById(id);
        if (!it || !(it instanceof FootageItem)) return _err("Not a footage item");
        var ms = it.mainSource;
        switch (mode) {
            case "IGNORE": ms.alphaMode = AlphaMode.IGNORE; break;
            case "STRAIGHT": ms.alphaMode = AlphaMode.STRAIGHT; break;
            case "PREMULTIPLIED": ms.alphaMode = AlphaMode.PREMULTIPLIED; break;
            default: return _err("Unknown alpha mode: " + mode);
        }
        return _ok({ id: id, alphaMode: mode });
    } catch (ex) {
        return _err("pbSetAlphaMode: " + ex.toString());
    }
}

function pbSetFieldSeparation(id, fieldType) {
    // fieldType: "OFF" | "UPPER_FIELD_FIRST" | "LOWER_FIELD_FIRST"
    try {
        var it = _getItemById(id);
        if (!it || !(it instanceof FootageItem)) return _err("Not a footage item");
        var ms = it.mainSource;
        switch (fieldType) {
            case "OFF": ms.fieldSeparationType = FieldSeparationType.OFF; break;
            case "UPPER_FIELD_FIRST": ms.fieldSeparationType = FieldSeparationType.UPPER_FIELD_FIRST; break;
            case "LOWER_FIELD_FIRST": ms.fieldSeparationType = FieldSeparationType.LOWER_FIELD_FIRST; break;
            default: return _err("Unknown field type: " + fieldType);
        }
        return _ok({ id: id, fieldSep: fieldType });
    } catch (ex) {
        return _err("pbSetFieldSeparation: " + ex.toString());
    }
}

function pbSetConformFrameRate(id, fps) {
    try {
        var it = _getItemById(id);
        if (!it || !(it instanceof FootageItem)) return _err("Not a footage item");
        it.mainSource.conformFrameRate = parseFloat(fps);
        return _ok({ id: id, conformFrameRate: parseFloat(fps) });
    } catch (ex) {
        return _err("pbSetConformFrameRate: " + ex.toString());
    }
}

// ─── Proxy ─────────────────────────────────────────────────────────────────
function pbSetProxy(id, filePath) {
    try {
        var it = _getItemById(id);
        if (!it || !(it instanceof FootageItem)) return _err("Not a footage item");
        var f = new File(filePath);
        if (!f.exists) return _err("Proxy file not found: " + filePath);
        it.setProxy(f);
        return _ok({ id: id, proxy: filePath });
    } catch (ex) {
        return _err("pbSetProxy: " + ex.toString());
    }
}

function pbRemoveProxy(id) {
    try {
        var it = _getItemById(id);
        if (!it || !(it instanceof FootageItem)) return _err("Not a footage item");
        it.setProxyToNone();
        return _ok({ id: id, proxyRemoved: true });
    } catch (ex) {
        return _err("pbRemoveProxy: " + ex.toString());
    }
}

// ─── Reload Footage ────────────────────────────────────────────────────────
function pbReloadFootage(id) {
    try {
        var it = _getItemById(id);
        if (!it || !(it instanceof FootageItem)) return _err("Not a footage item");
        if (!(it.mainSource instanceof FileSource)) return _err("No file source");
        it.replace(it.mainSource.file);
        return _ok({ id: id, reloaded: true });
    } catch (ex) {
        return _err("pbReloadFootage: " + ex.toString());
    }
}

// ─── Replace Footage ───────────────────────────────────────────────────────
function pbReplaceFootage(id, newFilePath) {
    try {
        var it = _getItemById(id);
        if (!it || !(it instanceof FootageItem)) return _err("Not a footage item");
        var f = new File(newFilePath);
        if (!f.exists) return _err("File not found: " + newFilePath);
        it.replace(f);
        return _ok({ id: id, replacedWith: newFilePath });
    } catch (ex) {
        return _err("pbReplaceFootage: " + ex.toString());
    }
}

// ─── Import File ───────────────────────────────────────────────────────────
function pbImportFile(filePath, folderId) {
    try {
        var f = new File(filePath);
        if (!f.exists) return _err("File not found: " + filePath);
        var io = new ImportOptions(f);
        var imported = app.project.importFile(io);
        if (folderId && folderId > 0) {
            var folder = _getItemById(folderId);
            if (folder && folder instanceof FolderItem) {
                imported.parentFolder = folder;
            }
        }
        return _ok({ id: imported.id, name: imported.name });
    } catch (ex) {
        return _err("pbImportFile: " + ex.toString());
    }
}

// ─── Import with File Dialog ───────────────────────────────────────────────
function pbImportDialog() {
    try {
        app.executeCommand(2003); // File > Import > File...
        return _ok({ importDialogOpened: true });
    } catch (ex) {
        return _err("pbImportDialog: " + ex.toString());
    }
}

function pbImportMultipleDialog() {
    try {
        app.executeCommand(2236); // File > Import > Multiple Files...
        return _ok({ opened: true });
    } catch (ex) {
        return _err("pbImportMultipleDialog: " + ex.toString());
    }
}

function pbNewSolid() {
    try {
        app.executeCommand(3001); // Layer > New > Solid...
        return _ok({ opened: true });
    } catch (ex) {
        return _err("pbNewSolid: " + ex.toString());
    }
}

// ─── Comp Thumbnail via saveFrameToPng ─────────────────────────────────────
// Poll for the output file in short steps instead of a fixed $.sleep(1000).
// saveFrameToPng usually finishes fast, so this cuts ~1s of frozen AE UI per
// thumbnail; the ceiling only applies to renders that are genuinely slow.
function _pbWaitForFile(outFile, maxMs) {
    if (outFile.exists) return true;
    var waited = 0;
    while (waited < maxMs) {
        $.sleep(50);
        waited += 50;
        if (outFile.exists) return true;
    }
    return false;
}

function pbSaveCompThumbnail(compId, outputPath, thumbWidth) {
    var origBpc, origLinear, tempComp = null;
    try {
        var it = _getItemById(compId);
        if (!it || !(it instanceof CompItem)) return _err("Not a comp: " + compId);
        if (typeof it.saveFrameToPng !== "function") {
            return _err("saveFrameToPng not available");
        }
        if (it.numLayers === 0) return _err("skip:empty");

        // Check if comp has any visual content (not just audio/null layers)
        var hasVisual = false;
        for (var li = 1; li <= it.numLayers; li++) {
            var lay = it.layer(li);
            if (lay.hasVideo) { hasVisual = true; break; }
        }
        if (!hasVisual) return _err("skip:audio-only");

        origBpc = app.project.bitsPerChannel;
        origLinear = app.project.linearBlending;
        app.project.bitsPerChannel = 8;
        app.project.linearBlending = false;

        // Render downscaled: nest the comp in a small temp comp so the PNG
        // comes out at thumbnail size instead of full comp resolution.
        // A 4K comp writes a ~400px PNG instead of a 4K one — much faster to
        // encode, write, and decode panel-side.
        var tw = thumbWidth || 400;
        var renderTarget = it;
        if (it.width > tw) {
            var scale = (tw / it.width) * 100;
            var th = Math.max(4, Math.round(it.height * tw / it.width));
            var fps = it.frameRate > 0 ? it.frameRate : 29.97;
            tempComp = app.project.items.addComp("__pb_thumb__", tw, th, it.pixelAspect || 1, Math.max(it.duration, 1 / fps), fps);
            var lay2 = tempComp.layers.add(it);
            lay2.transform.scale.setValue([scale, scale]);
            renderTarget = tempComp;
        }

        var outFile = new File(outputPath);
        if (outFile.exists) outFile.remove();

        // Try multiple render times until one produces a file
        var times = [it.duration * 0.1, 0, it.duration * 0.5, 1.0];
        for (var t = 0; t < times.length; t++) {
            var rt = Math.max(0, Math.min(times[t], it.duration));
            renderTarget.saveFrameToPng(rt, outFile);
            if (_pbWaitForFile(outFile, 1200)) break;
        }

        if (tempComp) { tempComp.remove(); tempComp = null; }
        app.project.bitsPerChannel = origBpc;
        app.project.linearBlending = origLinear;

        if (outFile.exists) {
            return _ok({ id: compId, thumbnail: outFile.fsName });
        }
        return _err("Comp thumb fail: " + it.name + " dur=" + it.duration + " layers=" + it.numLayers);
    } catch (ex) {
        try { if (tempComp) tempComp.remove(); } catch(e1) {}
        try { app.project.bitsPerChannel = origBpc; } catch(e2) {}
        try { app.project.linearBlending = origLinear; } catch(e3) {}
        return _err("pbSaveCompThumbnail: " + ex.toString());
    }
}
// Render thumbnail PNG for footage items (EXR, DPX, TGA, sequences, etc)
function pbSaveFootageThumbnail(itemId, outputPath) {
    try {
        var it = _getItemById(parseInt(itemId, 10));
        if (!it || !(it instanceof FootageItem)) return _err("Not a footage item");
        if (it.width === 0 || it.height === 0) return _err("No dimensions");

        var w = it.width;
        var h = it.height;
        if (w > 400) { h = Math.round(h * 400 / w); w = 400; }
        var fps = it.frameRate > 0 ? it.frameRate : 29.97;
        var dur = it.duration > 0 ? Math.min(it.duration, 10) : 2;

        var origBpc = app.project.bitsPerChannel;
        var origLinear = app.project.linearBlending;
        app.project.bitsPerChannel = 8;
        app.project.linearBlending = false;

        var tempComp = app.project.items.addComp("__pb_thumb__", w, h, it.pixelAspect || 1, dur, fps);
        var layer = tempComp.layers.add(it);

        if (it.width !== w || it.height !== h) {
            var sx = (w / it.width) * 100;
            var sy = (h / it.height) * 100;
            var s = Math.min(sx, sy);
            layer.transform.scale.setValue([s, s]);
        }

        if (typeof tempComp.saveFrameToPng !== "function") {
            tempComp.remove();
            app.project.bitsPerChannel = origBpc;
            app.project.linearBlending = origLinear;
            return _err("saveFrameToPng not available");
        }

        var outFile = new File(outputPath);
        if (outFile.exists) outFile.remove();

        // Try multiple render times until one produces a file
        var times = [dur * 0.1, 0, dur * 0.5];
        for (var t = 0; t < times.length; t++) {
            var rt = Math.max(0, Math.min(times[t], dur - (1.0 / fps)));
            tempComp.saveFrameToPng(rt, outFile);
            if (_pbWaitForFile(outFile, 1200)) break;
        }

        tempComp.remove();
        app.project.bitsPerChannel = origBpc;
        app.project.linearBlending = origLinear;

        if (outFile.exists) {
            return _ok({ id: parseInt(itemId, 10), thumbnail: outFile.fsName });
        }
        return _err("Footage thumb fail: " + it.name + " w=" + it.width + " dur=" + it.duration);
    } catch (ex) {
        try { app.project.bitsPerChannel = origBpc; } catch(e2) {}
        try { app.project.linearBlending = origLinear; } catch(e3) {}
        try {
            var tc = null;
            for (var i = 1; i <= app.project.numItems; i++) {
                if (app.project.item(i).name === "__pb_thumb__") { tc = app.project.item(i); break; }
            }
            if (tc) tc.remove();
        } catch(e4) {}
        return _err("pbSaveFootageThumbnail: " + ex.toString());
    }
}
// ─── Get Detailed Item Info (for detail panel) ─────────────────────────────
function pbGetItemDetail(id) {
    try {
        var it = _getItemById(id);
        if (!it) return _err("Item not found: " + id);

        var info = {
            id: it.id,
            name: it.name,
            label: it.label,
            comment: it.comment || "",
            typeName: it.typeName || ""
        };

        if (it instanceof CompItem) {
            info.itemType = "comp";
            info.width = it.width;
            info.height = it.height;
            info.pixelAspect = it.pixelAspect;
            info.frameRate = it.frameRate;
            info.duration = it.duration;
            info.durationStr = _formatDuration(it.duration);
            info.numLayers = it.numLayers;
            info.workAreaStart = it.workAreaStart;
            info.workAreaDuration = it.workAreaDuration;
            info.bgColor = [
                Math.round(it.bgColor[0] * 255),
                Math.round(it.bgColor[1] * 255),
                Math.round(it.bgColor[2] * 255)
            ];
            // usedIn
            var usedNames = [];
            if (it.usedIn) {
                for (var u = 0; u < it.usedIn.length; u++) {
                    usedNames.push(it.usedIn[u].name);
                }
            }
            info.usedIn = usedNames;
        } else if (it instanceof FolderItem) {
            info.itemType = "folder";
            info.numItems = it.numItems;
        } else if (it instanceof FootageItem) {
            if (_isSolid(it)) {
                info.itemType = "solid";
                info.width = it.width;
                info.height = it.height;
                var clr = it.mainSource.color;
                info.solidColor = [
                    Math.round(clr[0] * 255),
                    Math.round(clr[1] * 255),
                    Math.round(clr[2] * 255)
                ];
            } else {
                info.itemType = _isAudioOnly(it) ? "audio" : "footage";
                info.width = it.width;
                info.height = it.height;
                info.pixelAspect = it.pixelAspect;
                info.frameRate = it.frameRate;
                info.duration = it.duration;
                info.durationStr = _formatDuration(it.duration);
                info.hasVideo = it.hasVideo;
                info.hasAudio = it.hasAudio;

                if (it.mainSource instanceof FileSource) {
                    info.file = it.mainSource.file.fsName;
                    info.isStill = (it.mainSource.isStill === true);
                    try {
                        info.alphaMode = String(it.mainSource.alphaMode);
                        info.invertAlpha = it.mainSource.invertAlpha;
                        info.fieldSep = String(it.mainSource.fieldSeparationType);
                        info.conformFrameRate = it.mainSource.conformFrameRate;
                    } catch (e3) { }
                }

                // Proxy
                try {
                    if (it.proxySource && it.proxySource !== it.mainSource) {
                        info.hasProxy = true;
                        if (it.proxySource instanceof FileSource) {
                            info.proxyFile = it.proxySource.file.fsName;
                        }
                    } else {
                        info.hasProxy = false;
                    }
                } catch (e4) { }

                // usedIn
                var usedNames2 = [];
                if (it.usedIn) {
                    for (var u2 = 0; u2 < it.usedIn.length; u2++) {
                        usedNames2.push(it.usedIn[u2].name);
                    }
                }
                info.usedIn = usedNames2;
            }
        }

        return _ok(info);
    } catch (ex) {
        return _err("pbGetItemDetail: " + ex.toString());
    }
}

// ─── Set Comment ───────────────────────────────────────────────────────────
function pbSetComment(id, text) {
    try {
        var it = _getItemById(id);
        if (!it) return _err("Item not found");
        it.comment = text;
        return _ok({ id: id, comment: text });
    } catch (ex) {
        return _err("pbSetComment: " + ex.toString());
    }
}

// ─── Composition Settings ──────────────────────────────────────────────────
function pbSetCompSettings(id, settingsJson) {
    try {
        var it = _getItemById(id);
        if (!it || !(it instanceof CompItem)) return _err("Not a comp");
        var s = JSON.parse(settingsJson);
        if (s.name !== undefined) it.name = s.name;
        if (s.width !== undefined) it.width = parseInt(s.width, 10);
        if (s.height !== undefined) it.height = parseInt(s.height, 10);
        if (s.pixelAspect !== undefined) it.pixelAspect = parseFloat(s.pixelAspect);
        if (s.duration !== undefined) it.duration = parseFloat(s.duration);
        if (s.frameRate !== undefined) it.frameRate = parseFloat(s.frameRate);
        if (s.bgColor !== undefined) {
            it.bgColor = [s.bgColor[0] / 255, s.bgColor[1] / 255, s.bgColor[2] / 255];
        }
        return _ok({ id: id, updated: true });
    } catch (ex) {
        return _err("pbSetCompSettings: " + ex.toString());
    }
}

// ─── Render Comps (add to render queue) ────────────────────────────────────
function pbAddToRenderQueue(id) {
    try {
        var it = _getItemById(id);
        if (!it || !(it instanceof CompItem)) return _err("Not a comp");
        var rqi = app.project.renderQueue.items.add(it);
        return _ok({ id: id, renderQueueItem: rqi.index });
    } catch (ex) {
        return _err("pbAddToRenderQueue: " + ex.toString());
    }
}

// ─── Get Project Folder Structure ──────────────────────────────────────────
function pbGetFolderTree() {
    try {
        var proj = app.project;
        var tree = [];
        // Root
        tree.push({ id: 0, name: "Root", parentId: -1 });
        for (var i = 1; i <= proj.numItems; i++) {
            var it = proj.item(i);
            if (it instanceof FolderItem) {
                tree.push({
                    id: it.id,
                    name: it.name,
                    parentId: it.parentFolder ? it.parentFolder.id : 0,
                    numItems: it.numItems
                });
            }
        }
        return _ok(tree);
    } catch (ex) {
        return _err("pbGetFolderTree: " + ex.toString());
    }
}

// ─── Project Settings (color depth, working space, etc.) ──────────────────
function pbGetProjectSettings() {
    try {
        var proj = app.project;
        if (!proj) return _err("No project open");
        var info = {
            bitsPerChannel: proj.bitsPerChannel,
            linearBlending: proj.linearBlending,
            transparencyGridThumbnails: proj.transparencyGridThumbnails
        };
        try { info.expressionEngine = proj.expressionEngine; } catch(e) {}
        try { info.workingSpace = proj.workingSpace; } catch(e) {}
        try { info.workingGamma = proj.workingGamma; } catch(e) {}
        try { info.linearizeWorkingSpace = proj.linearizeWorkingSpace; } catch(e) {}
        try { info.compensateForSceneReferredProfiles = proj.compensateForSceneReferredProfiles; } catch(e) {}
        return _ok(info);
    } catch (ex) {
        return _err("pbGetProjectSettings: " + ex.toString());
    }
}

function pbSetBitsPerChannel(bits) {
    try {
        app.project.bitsPerChannel = parseInt(bits, 10);
        return _ok({ bitsPerChannel: app.project.bitsPerChannel });
    } catch (ex) {
        return _err("pbSetBitsPerChannel: " + ex.toString());
    }
}

function pbSetLinearBlending(on) {
    try {
        app.project.linearBlending = (on === "true" || on === true);
        return _ok({ linearBlending: app.project.linearBlending });
    } catch (ex) {
        return _err("pbSetLinearBlending: " + ex.toString());
    }
}

function pbAddItemsToCompAtTime(idsStr) {
    try {
        var ids = idsStr.split(",");
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return _err("No active composition");
        app.beginUndoGroup("Add to Comp from Browser");
        var playhead = comp.time;
        var added = [];
        for (var i = 0; i < ids.length; i++) {
            var id = parseInt(ids[i], 10);
            var it = _getItemById(id);
            if (it) {
                var layer = comp.layers.add(it);
                layer.startTime = playhead;
                added.push(it.name);
            }
        }
        app.endUndoGroup();
        return _ok({ added: added, toComp: comp.name });
    } catch (ex) {
        return _err("pbAddItemsToCompAtTime: " + ex.toString());
    }
}

// Add items sequentially — each starts where the previous one ends
function pbAddItemsSequential(idsStr) {
    try {
        var ids = idsStr.split(",");
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) return _err("No active composition");
        app.beginUndoGroup("Add Sequential to Comp");
        var currentTime = comp.time;
        var added = [];
        for (var i = 0; i < ids.length; i++) {
            var id = parseInt(ids[i], 10);
            var it = _getItemById(id);
            if (it) {
                var layer = comp.layers.add(it);
                layer.startTime = currentTime;
                var dur = it.duration > 0 ? it.duration : 5;
                currentTime += dur;
                added.push(it.name);
            }
        }
        app.endUndoGroup();
        return _ok({ added: added, toComp: comp.name });
    } catch (ex) {
        return _err("pbAddItemsSequential: " + ex.toString());
    }
}

// ─── Open native AE Project Settings dialog ────────────────────────────────
function pbOpenProjectSettings() {
    try {
        app.executeCommand(2611);
        return _ok({ opened: true });
    } catch (ex) {
        return _err("pbOpenProjectSettings: " + ex.toString());
    }
}

// Try to open Project Settings on Color tab
// In AE 2024+, File > Project Settings has sub-menu items for each tab
function pbOpenProjectSettingsColor() {
    try {
        // Try various menu command names that might target the Color tab directly
        var colorCmdNames = [
            "Color...",
            "Color Settings...",
            "Project Settings - Color",
            "Project Settings > Color"
        ];
        for (var i = 0; i < colorCmdNames.length; i++) {
            try {
                var cmdId = app.findMenuCommandId(colorCmdNames[i]);
                if (cmdId && cmdId > 0) {
                    app.executeCommand(cmdId);
                    return _ok({ opened: true, method: colorCmdNames[i], cmdId: cmdId });
                }
            } catch (e2) {}
        }
        // Fallback: open regular Project Settings
        app.executeCommand(2611);
        return _ok({ opened: true, method: "fallback" });
    } catch (ex) {
        return _err("pbOpenProjectSettingsColor: " + ex.toString());
    }
}

// ─── Lightweight change detection (for fast polling) ───────────────────────
function pbQuickHash() {
    try {
        var proj = app.project;
        if (!proj) return _err("No project");
        var n = proj.numItems;
        var h = n + ":";
        for (var i = 1; i <= n; i++) {
            var it = proj.item(i);
            h += it.id + "," + it.label + "," + (it.parentFolder ? it.parentFolder.id : 0) + ";";
        }
        return _ok({ count: n, hash: h });
    } catch (ex) {
        return _err("pbQuickHash: " + ex.toString());
    }
}

// ─── Set Default Import Folder ─────────────────────────────────────────────
function pbSetDefaultImportFolder(path) {
    try {
        var f = new Folder(path);
        if (!f.exists) return _err("Folder not found: " + path);
        app.project.setDefaultImportFolder(f);
        return _ok({ path: path });
    } catch (ex) {
        return _err("pbSetDefaultImportFolder: " + ex.toString());
    }
}

// ─── Get current folder structure as a nested tree ─────────────────────────
function pbGetFolderStructure() {
    try {
        var proj = app.project;
        // Build tree recursively from root
        function getChildren(parentId) {
            var children = [];
            for (var i = 1; i <= proj.numItems; i++) {
                var it = proj.item(i);
                if (it instanceof FolderItem) {
                    var pid = it.parentFolder ? it.parentFolder.id : 0;
                    if (pid === parentId) {
                        children.push({
                            name: it.name,
                            children: getChildren(it.id)
                        });
                    }
                }
            }
            return children;
        }
        var tree = getChildren(app.project.rootFolder.id);
        return _ok(tree);
    } catch (ex) {
        return _err("pbGetFolderStructure: " + ex.toString());
    }
}

// ─── Create folder tree from a saved structure ─────────────────────────────
function pbCreateFolderTree(jsonStr) {
    try {
        var tree = JSON.parse(jsonStr);
        app.beginUndoGroup("Apply Folder Preset");

        function createLevel(items, parentFolder) {
            for (var i = 0; i < items.length; i++) {
                var entry = items[i];
                var name = (typeof entry === "string") ? entry : entry.name;
                if (!name) continue;

                // Check if folder already exists at this level
                var existing = null;
                for (var j = 1; j <= parentFolder.numItems; j++) {
                    if (parentFolder.item(j) instanceof FolderItem && parentFolder.item(j).name === name) {
                        existing = parentFolder.item(j);
                        break;
                    }
                }

                var folder = existing || app.project.items.addFolder(name);
                if (!existing) {
                    folder.parentFolder = parentFolder;
                }

                // Recurse into children
                if (entry.children && entry.children.length > 0) {
                    createLevel(entry.children, folder);
                }
            }
        }

        createLevel(tree, app.project.rootFolder);
        app.endUndoGroup();
        return _ok({ created: true });
    } catch (ex) {
        return _err("pbCreateFolderTree: " + ex.toString());
    }
}

// ─── Get current project path (for change detection) ──────────────────────
function pbGetProjectPath() {
    try {
        var p = app.project;
        return _ok({
            path: p.file ? p.file.fsName : "",
            name: p.file ? p.file.name : "Untitled"
        });
    } catch (ex) {
        return _err("pbGetProjectPath: " + ex.toString());
    }
}

// Signal that JSX loaded successfully
"hostPB.jsx loaded v5.9";
