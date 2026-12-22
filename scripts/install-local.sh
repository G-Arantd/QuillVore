#!/usr/bin/env bash
set -e

# Garante a execução a partir da raiz do repositório
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

BIN_DIR="$HOME/.local/bin"
APPS_DIR="$HOME/.local/share/applications"
ICON_THEME_DIR="$HOME/.local/share/icons/hicolor"

echo "==> [1/4] Compilando frontend e backend em modo release..."
pnpm tauri build --no-bundle

echo "==> [2/4] Instalando executável..."
install -Dm755 src-tauri/target/release/quillvore "$BIN_DIR/quillvore"

echo "==> [3/4] Instalando ícones no tema hicolor..."
install -Dm644 src-tauri/icons/32x32.png "$ICON_THEME_DIR/32x32/apps/quillvore.png"
install -Dm644 src-tauri/icons/64x64.png "$ICON_THEME_DIR/64x64/apps/quillvore.png"
install -Dm644 src-tauri/icons/128x128.png "$ICON_THEME_DIR/128x128/apps/quillvore.png"
install -Dm644 src-tauri/icons/128x128@2x.png "$ICON_THEME_DIR/256x256/apps/quillvore.png"
install -Dm644 src-tauri/icons/icon.png "$ICON_THEME_DIR/512x512/apps/quillvore.png"
rm -f "$HOME/.local/share/icons/quillvore.png"

echo "==> [4/4] Configurando atalho no menu de aplicativos e atualizando caches..."
mkdir -p "$APPS_DIR"
cat <<EOF > "$APPS_DIR/quillvore.desktop"
[Desktop Entry]
Name=QuillVore
Comment=Modern notes desktop app
Exec=$BIN_DIR/quillvore
Icon=quillvore
Terminal=false
Type=Application
Categories=Office;Utility;TextEditor;
StartupNotify=true
StartupWMClass=quillvore
EOF

if command -v update-desktop-database >/dev/null 2>&1; then
	update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
fi

if command -v gtk-update-icon-cache >/dev/null 2>&1; then
	gtk-update-icon-cache -f -t "$ICON_THEME_DIR" >/dev/null 2>&1 || true
fi

if command -v kbuildsycoca6 >/dev/null 2>&1; then
	kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
elif command -v kbuildsycoca5 >/dev/null 2>&1; then
	kbuildsycoca5 --noincremental >/dev/null 2>&1 || true
fi

echo "✓ QuillVore instalado/atualizado com sucesso no seu sistema!"
