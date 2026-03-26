Ajouter un .bat pour tout démarrer:


@echo off
REM --- HugoChat + ngrok simple BAT ---

REM Définir le mot de passe admin pour le serveur
set ADMIN_START_PASSWORD=100610

REM Aller dans le dossier du serveur
cd /d "C:\Users\Hugo\Desktop\HugoChat"

REM Lancer le serveur Node.js
echo Lancement de HugoChat...
start "" cmd /k "node server.js"

REM Pause pour éviter de lancer ngrok avant que le serveur ne soit prêt
timeout /t 2 /nobreak > nul

REM Lancer ngrok sur le port 3000 (ou autre si serveur change de port)
echo Lancement de ngrok...
start "" "C:\Users\Hugo\Desktop\ngrok.exe" http 3000

pause
