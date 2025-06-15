#!/data/data/com.termux/files/usr/bin/bash

# ───── Colores ─────
verde="\e[32m"
rojo="\e[31m"
cyan="\e[36m"
amarillo="\e[33m"
reset="\e[0m"

# ───── Verificar e instalar dependencias ─────
function verificar_dependencias() {
    clear
    echo -e "${amarillo}🔍 Verificando dependencias...${reset}"

    if ! command -v python &> /dev/null; then
        echo -e "${cyan}📦 Instalando Python...${reset}"
        pkg install -y python
    fi

    if ! command -v ffmpeg &> /dev/null; then
        echo -e "${cyan}🎞 Instalando ffmpeg...${reset}"
        pkg install -y ffmpeg
    fi

    if ! command -v yt-dlp &> /dev/null; then
        echo -e "${cyan}📥 Instalando yt-dlp...${reset}"
        pip install yt-dlp
    fi
}

# ───── Menú principal ─────
function mostrar_menu() {
    clear
    echo -e "${cyan}============================"
    echo -e " 🔻 Hackabner Descargas Pro"
    echo -e "============================${reset}"
    echo -e "${verde}1.${reset} Instagram"
    echo -e "${verde}2.${reset} YouTube"
    echo -e "${verde}3.${reset} Facebook"
    echo -e "${verde}4.${reset} Películas"
    echo -e "${verde}5.${reset} MP3"
    echo -e "${verde}6.${reset} TikTok"
    echo -e "${verde}7.${reset} Buscar x Nombre"
    echo -e "${rojo}0.${reset} Salir"
    echo -ne "${amarillo}👉 Elige opción: ${reset}"
    read opcion
}

# ───── Funciones de descarga ─────
function descargar() {
    echo -ne "${cyan}🔗 Enlace: ${reset}"
    read link
    echo -e "${amarillo}⬇️ Descargando...${reset}"
    yt-dlp "$link"
    echo -e "${verde}✅ Descarga completa.${reset}"
    read -p "🔁 Enter para menú..."
}

function descargar_mp3() {
    echo -ne "${cyan}🔗 Enlace YouTube: ${reset}"
    read link
    yt-dlp --extract-audio --audio-format mp3 "$link"
    echo -e "${verde}✅ MP3 descargado.${reset}"
    read -p "🔁 Enter para menú..."
}

function buscar_nombre() {
    echo -ne "${cyan}🔍 Buscar: ${reset}"
    read nombre
    echo -ne "${amarillo}🎧 m = música | 📹 v = video: ${reset}"
    read tipo

    if [[ $tipo == "m" ]]; then
        yt-dlp --extract-audio --audio-format mp3 "ytsearch1:$nombre"
    elif [[ $tipo == "v" ]]; then
        yt-dlp "ytsearch1:$nombre"
    else
        echo -e "${rojo}❌ Tipo inválido (usa 'm' o 'v').${reset}"
    fi
    echo -e "${verde}✅ Finalizado.${reset}"
    read -p "🔁 Enter para menú..."
}

# ───── Ejecutar script ─────
verificar_dependencias
while true; do
    mostrar_menu
    case $opcion in
        1) descargar ;;
        2) descargar ;;
        3) descargar ;;
        4) descargar ;;
        5) descargar_mp3 ;;
        6) descargar ;;
        7) buscar_nombre ;;
        0) echo -e "${rojo}👋 Saliendo...${reset}"; exit ;;
        *) echo -e "${rojo}❌ Opción inválida.${reset}"; sleep 2 ;;
    esac
done
