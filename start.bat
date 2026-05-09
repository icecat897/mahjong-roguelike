@echo off
chcp 65001 >nul
title 麻将构筑闯关 - 开发服务器
setlocal

cd /d "%~dp0web"
if errorlevel 1 (
    echo [错误] 找不到 web 目录
    pause
    exit /b 1
)

if not exist node_modules (
    echo [初次运行] 安装依赖，约 1-2 分钟...
    call npm install
    if errorlevel 1 (
        echo.
        echo [错误] 依赖安装失败，请检查网络或 Node.js
        pause
        exit /b 1
    )
)

echo.
echo === 启动开发服务器 ===
echo  地址: http://localhost:5173/
echo  关闭此窗口或按 Ctrl+C 停止服务器
echo.

start "" /b cmd /c "timeout /t 5 /nobreak >nul && start http://localhost:5173/"

call npm run dev

echo.
echo === 服务器已停止 ===
pause
