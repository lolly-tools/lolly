// SPDX-License-Identifier: MPL-2.0
/**
 * The brand's colours as a Blender extension: a zip a person drops on the Blender
 * window. The script inside is the one the desktop app places, held here as text
 * because the packaged CLI and the web app carry no loose Python file. Edit
 * shells/tauri-shared/creative-apps/lolly_brand.py and copy it here:
 * packages/node-shell/test/blender-extension.test.ts fails while the two differ.
 */
import { strToU8, zipSync } from 'fflate';

export const BLENDER_SCRIPT = `# SPDX-License-Identifier: MPL-2.0
"""Brand colours from Lolly, as a Blender palette and a set of materials.

Reads the palette file beside this script, so a new palette needs no new script.
Adds nothing to a scene until the person presses a button in the Lolly panel.
"""

import os

import bpy

bl_info = {
    "name": "Lolly brand colours",
    "author": "Lolly",
    "version": (1, 0, 0),
    "blender": (4, 2, 0),
    "location": "3D View > Sidebar > Lolly",
    "description": "Brand colours as a palette and materials",
    "category": "Material",
}

PALETTE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lolly_brand.gpl")
MAX_COLOURS = 512


def read_palette(path):
    """The name and (label, r, g, b) rows of a GIMP palette file, channels 0 to 1."""
    name, rows = "Lolly", []
    try:
        with open(path, encoding="utf-8", errors="replace") as handle:
            lines = handle.read(1024 * 1024).splitlines()
    except OSError:
        return name, rows
    if not lines or not lines[0].startswith("GIMP Palette"):
        return name, rows
    for line in lines[1:]:
        if line.startswith("Name:"):
            name = line[5:].strip() or name
            continue
        parts = line.split(None, 3)
        if len(parts) < 3 or not all(len(p) <= 3 and p.isascii() and p.isdigit() for p in parts[:3]):
            continue
        channels = [min(255, int(part)) / 255 for part in parts[:3]]
        label = parts[3].strip() if len(parts) > 3 else "Colour"
        rows.append((label, *channels))
        if len(rows) >= MAX_COLOURS:
            break
    return name, rows


def find_ours(items, key, value):
    """The item this script made. A copy carries the same tag under another name, so the
    name it was given has to match as well: a copy belongs to the person."""
    return next((i for i in items if i.get(key) == value and i.get("lolly_name") == i.name), None)


def to_linear(value):
    return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4


class LOLLY_OT_add_palette(bpy.types.Operator):
    bl_idname = "lolly.add_palette"
    bl_label = "Add palette"
    bl_description = "Add the brand colours as a palette for painting"
    bl_options = {"REGISTER", "UNDO"}

    def execute(self, context):
        name, rows = read_palette(PALETTE_FILE)
        if not rows:
            self.report({"WARNING"}, "No Lolly colours found")
            return {"CANCELLED"}
        # As for materials: a palette the person made is left alone, whatever its name.
        palette = find_ours(bpy.data.palettes, "lolly_palette", name)
        if palette is None:
            palette = bpy.data.palettes.new(name)
            palette["lolly_palette"] = name
            palette["lolly_name"] = palette.name
            palette.use_fake_user = True
        palette.colors.clear()
        # Palettes hold linear colour from 5.0 and display colour before that.
        linear = bpy.app.version >= (5, 0, 0)
        for _label, *rgb in rows:
            palette.colors.new().color = [to_linear(c) for c in rgb] if linear else rgb
        self.report({"INFO"}, f"{len(rows)} colours added")
        return {"FINISHED"}


class LOLLY_OT_add_materials(bpy.types.Operator):
    bl_idname = "lolly.add_materials"
    bl_label = "Add materials"
    bl_description = "Add one material for each brand colour, or update those already here"
    bl_options = {"REGISTER", "UNDO"}

    def execute(self, context):
        name, rows = read_palette(PALETTE_FILE)
        if not rows:
            self.report({"WARNING"}, "No Lolly colours found")
            return {"CANCELLED"}
        for label, *rgb in rows:
            title = f"{name} {label}"
            # Materials a person made are never changed: only ones this script tagged.
            material = find_ours(bpy.data.materials, "lolly_colour", title)
            if material is None:
                material = bpy.data.materials.new(title)
                material["lolly_colour"] = title
                material["lolly_name"] = material.name
                material.use_fake_user = True
            colour = (*[to_linear(c) for c in rgb], 1.0)
            if material.node_tree is None:
                material.use_nodes = True
            shader = next((n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if shader is not None:
                shader.inputs["Base Color"].default_value = colour
            material.diffuse_color = colour
        self.report({"INFO"}, f"{len(rows)} materials ready")
        return {"FINISHED"}


class LOLLY_PT_brand(bpy.types.Panel):
    bl_idname = "LOLLY_PT_brand"
    bl_label = "Lolly"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "Lolly"

    def draw(self, context):
        self.layout.operator("lolly.add_materials", icon="MATERIAL")
        self.layout.operator("lolly.add_palette", icon="COLOR")


CLASSES = (LOLLY_OT_add_palette, LOLLY_OT_add_materials, LOLLY_PT_brand)


def register():
    for cls in CLASSES:
        bpy.utils.register_class(cls)


def unregister():
    for cls in reversed(CLASSES):
        bpy.utils.unregister_class(cls)
`;

const MANIFEST = `schema_version = "1.0.0"
id = "lolly_brand"
version = "1.0.0"
name = "Lolly brand colours"
tagline = "Brand colours as a palette and materials"
maintainer = "Lolly"
type = "add-on"
blender_version_min = "4.2.0"
license = ["SPDX:MPL-2.0"]
`;

/** `palette` is a GIMP palette (`paletteGpl`), which is what the script reads. */
export function blenderExtension(palette: string): Uint8Array {
  // A fixed date, so the same palette always gives the same bytes.
  const options = { mtime: new Date('2026-01-01T00:00:00') };
  return zipSync({
    'blender_manifest.toml': [strToU8(MANIFEST), options],
    '__init__.py': [strToU8(BLENDER_SCRIPT), options],
    'lolly_brand.gpl': [strToU8(palette), options],
  });
}
