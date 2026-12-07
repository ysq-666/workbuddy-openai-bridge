@echo off
title Push to GitHub
cd /d "%~dp0"

echo ============================================
echo   Push workbuddy-openai-bridge to GitHub
echo ============================================
echo.

set /p GHUSER="Enter your GitHub username: "
if "%GHUSER%"=="" (
  echo [ERROR] No username entered.
  pause
  exit /b 1
)

echo.
echo Remote URL will be:
echo   https://github.com/%GHUSER%/workbuddy-openai-bridge.git
echo.
echo IMPORTANT: create an EMPTY repo with that name on GitHub first.
echo Do NOT add README or license there - this repo already has them.
echo.
pause

echo Updating package.json URLs...
node -e "const fs=require('fs');const p='package.json';let s=fs.readFileSync(p,'utf8');s=s.replace(/github\.com\/AAA/g,'github.com/'+process.argv[1]);fs.writeFileSync(p,s);console.log('done');" %GHUSER%
git add package.json
git commit -m "Set repository URLs to %GHUSER%" 2>nul

git remote remove origin 2>nul
git remote add origin https://github.com/%GHUSER%/workbuddy-openai-bridge.git
git push -u origin main
if errorlevel 1 (
  echo.
  echo [ERROR] Push failed. GitHub likely asked for credentials.
  echo Use a Personal Access Token as the password when prompted:
  echo   GitHub ^> Settings ^> Developer settings ^> Personal access tokens ^> Tokens ^(classic^)
  echo   Generate a token with "repo" scope, paste it as the password.
) else (
  echo.
  echo SUCCESS. Repo is live at:
  echo   https://github.com/%GHUSER%/workbuddy-openai-bridge
)
pause
