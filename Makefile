.PHONY: up down logs reset test app admin server

up:
	docker compose up --build -d
	@echo ""
	@echo "  API    http://localhost:3000/docs"
	@echo "  Admin  http://localhost:8080  (admin@takeoff.dev / takeoff-admin)"
	@echo ""

down:
	docker compose down

logs:
	docker compose logs -f server

reset:
	docker compose down -v

test:
	cd server && npm test

server:
	cd server && npm run dev

admin:
	cd admin && npm run dev

app:
	cd app && flutter run
