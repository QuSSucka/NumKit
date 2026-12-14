#!/bin/sh
# Сборка: проверка типов TypeScript и упаковка в один файл js/numkit.js
npx tsc -p . && npx esbuild src/ui/main.ts --bundle --format=iife --target=es2020 --outfile=js/numkit.js && npx esbuild tests/run.ts --bundle --platform=node --outfile=tests/run.js
