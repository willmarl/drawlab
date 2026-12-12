#!/usr/bin/env bash
# Hide the mouse/pen cursor on KDE Plasma (Wayland) while you draw.
#
# On Wayland, KWin draws the pen's cursor itself, so a web page cannot hide it
# (see .cursor/rules/stylus-cursor.mdc). This swaps in a fully transparent
# cursor theme instead, and puts your own theme back afterwards.
#
#   kde-drawing-cursor.sh hide     # invisible cursor (mouse too)
#   kde-drawing-cursor.sh show     # your normal cursor theme again
#   kde-drawing-cursor.sh toggle   # bind this to a shortcut or a pad button
#   kde-drawing-cursor.sh install  # add "Drawlab cursor toggle" to the app menu
#
# Lost your cursor? Press Alt+Space and run "kde-drawing-cursor.sh show",
# or run `plasma-apply-cursortheme breeze_cursors` in any terminal.
set -euo pipefail

THEME=DrawlabInvisible
THEME_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/icons/$THEME"
STATE_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/drawlab-cursor"
SAVED="$STATE_DIR/previous-theme"

current_theme() {
  local t
  t=$(kreadconfig6 --file kcminputrc --group Mouse --key cursorTheme 2>/dev/null || true)
  echo "${t:-breeze_cursors}"
}

# Every cursor name any installed theme uses, each pointing at one blank image.
build_theme() {
  mkdir -p "$THEME_DIR/cursors"
  cat >"$THEME_DIR/index.theme" <<EOF
[Icon Theme]
Name=Drawlab Invisible
Comment=Transparent cursors for drawing with a tablet
EOF
  python3 - "$THEME_DIR/cursors/default" <<'PY'
import struct, sys
# Xcursor file: header, table of contents, then one transparent image per size.
sizes = [16, 24, 32, 48, 64, 96]
chunks, toc = [], []
offset = 16 + 12 * len(sizes)
for s in sizes:
    image = struct.pack("<9I", 36, 0xFFFD0002, s, 1, s, s, 0, 0, 0) + b"\0" * (4 * s * s)
    toc.append(struct.pack("<3I", 0xFFFD0002, s, offset))
    chunks.append(image)
    offset += len(image)
with open(sys.argv[1], "wb") as f:
    f.write(b"Xcur" + struct.pack("<3I", 16, 0x10000, len(sizes)))
    f.write(b"".join(toc) + b"".join(chunks))
PY
  local names=() dir
  for dir in /usr/share/icons/*/cursors "$HOME"/.icons/*/cursors \
    "${XDG_DATA_HOME:-$HOME/.local/share}"/icons/*/cursors; do
    [[ -d $dir && $dir != "$THEME_DIR/cursors" ]] || continue
    for f in "$dir"/*; do names+=("$(basename "$f")"); done
  done
  local name
  for name in $(printf '%s\n' "${names[@]}" | sort -u); do
    [[ $name == default ]] || ln -sf default "$THEME_DIR/cursors/$name"
  done
}

hide() {
  [[ -f $THEME_DIR/cursors/default ]] || build_theme
  local cur
  cur=$(current_theme)
  if [[ $cur != "$THEME" ]]; then
    mkdir -p "$STATE_DIR"
    echo "$cur" >"$SAVED"
  fi
  plasma-apply-cursortheme "$THEME" >/dev/null
  echo "Cursor hidden. Run '$(basename "$0") show' to bring it back."
}

show() {
  local prev=breeze_cursors
  [[ -s $SAVED ]] && prev=$(<"$SAVED")
  plasma-apply-cursortheme "$prev" >/dev/null
  echo "Cursor theme restored: $prev"
}

install_entry() {
  local self bin apps
  self=$(readlink -f "$0")
  bin="$HOME/.local/bin/kde-drawing-cursor.sh"
  apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
  mkdir -p "$HOME/.local/bin" "$apps"
  ln -sf "$self" "$bin"
  cat >"$apps/drawlab-cursor-toggle.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Drawlab cursor toggle
Comment=Hide or show the cursor for tablet drawing
Exec=$bin toggle
Icon=input-tablet
Terminal=false
Categories=Utility;
EOF
  build_theme
  echo "Installed $bin and the 'Drawlab cursor toggle' launcher."
  echo "Give it a shortcut: System Settings > Keyboard > Shortcuts > Add New > Application."
}

case "${1:-toggle}" in
  hide) hide ;;
  show) show ;;
  toggle) if [[ $(current_theme) == "$THEME" ]]; then show; else hide; fi ;;
  install) install_entry ;;
  rebuild) build_theme && echo "Rebuilt $THEME_DIR" ;;
  *) sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
