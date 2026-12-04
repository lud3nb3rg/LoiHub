.PHONY: up down re fclean index start pull-images

# `make up` lance toute la stack ET indexe automatiquement la recherche
# (service `indexer` du docker-compose : attend db + elasticsearch, indexe, se termine).
up: pull-images
up:
	@powershell -NoProfile -Command "$$ErrorActionPreference = 'Stop'; for ($$i = 1; $$i -le 3; $$i++) { docker compose up -d --build --remove-orphans; if ($$LASTEXITCODE -eq 0) { exit 0 }; if ($$i -eq 3) { exit $$LASTEXITCODE }; Write-Host \"Docker pull failed, retrying ($$i/3)...\"; Start-Sleep -Seconds 5 }"
	@echo "Acces au service : http://localhost:3000"

down:
	docker compose down

re: down up

fclean:
	docker compose down -v

# Ré-indexer la recherche à la demande, sans redémarrer la stack.
index:
	docker compose run --rm indexer

# Pré-télécharge les images nécessaires avec retries, pour éviter qu'un `up`
# ou `start` échoue au milieu d'un pull réseau transitoire.
pull-images:
	@powershell -NoProfile -Command "$$services = 'db','elasticsearch'; for ($$i = 1; $$i -le 5; $$i++) { docker compose pull $$services; if ($$LASTEXITCODE -eq 0) { exit 0 }; if ($$i -eq 5) { exit $$LASTEXITCODE }; Write-Host \"Docker pull failed, retrying ($$i/5)...\"; Start-Sleep -Seconds 10 }"

# Démarre seulement le front Next.js en local.
# Nécessite `src/front/.env.local` (copié depuis `.env.local.example`).
start: pull-images
start:
	@powershell -NoProfile -Command "$$envFile = 'src/front/.env.local'; if (-not (Test-Path $$envFile)) { Write-Error 'Missing src/front/.env.local. Copy src/front/.env.local.example first.'; exit 1 }; for ($$i = 1; $$i -le 3; $$i++) { docker compose up -d db elasticsearch; if ($$LASTEXITCODE -eq 0) { break }; if ($$i -eq 3) { exit $$LASTEXITCODE }; Write-Host \"Docker pull failed, retrying ($$i/3)...\"; Start-Sleep -Seconds 5 }; if ($$LASTEXITCODE -ne 0) { exit $$LASTEXITCODE }; Set-Location src/front; npm.cmd run start"
