.PHONY: setup dev test

setup:
	cd frontend && npm install

# http://localhost:5173, Ctrl+C gasi.
dev:
	cd frontend && npm run dev

test:
	cd frontend && npm run typecheck && npm test
