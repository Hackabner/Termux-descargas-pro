#!/data/data/com.termux/files/usr/bin/bash

# Colores
verde="\e[32m"
amarillo="\e[33m"
cyan="\e[36m"
reset="\e[0m"

echo -e "${cyan}🔧 Instalando Hackabner Descargas Pro...${reset}"

# Crear carpeta
mkdir -p $HOME/.hackabner

# Mover el script principal
cp hackabner.sh $HOME/.hackabner/

# Dar permisos
chmod +x $HOME/.hackabner/hackabner.sh

# Crear alias en bin
ln -sf $HOME/.hackabner/hackabner.sh $PREFIX/bin/hackabner

echo -e "${verde}✅ Instalación completa.${reset}"
echo -e "${amarillo}👉 Ejecuta con: ${reset}${cyan}hackabner${reset}"
