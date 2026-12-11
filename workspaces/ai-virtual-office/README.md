# AI Virtual Office Prototype

Telegram Mini App prototype for PRB AI Company × Nara Quiet Studio.

## Current scope

- Mobile-first single-page interface for Telegram Mini Apps.
- Home, Office, AI Chat, Task Board, Monitoring, and Reports views.
- Lightweight isometric office floorplan placeholder built with CSS.
- Demo agent roster and demo task data.
- Display modes: 3D (visual placeholder), Lite, and Dashboard (mode selection prototype).
- Telegram WebApp SDK bootstrap (ready and expand) when opened inside Telegram.

## Important limitations

This is a frontend prototype only. It does not yet connect to:
- Telegram bot launch configuration or authentication validation.
- FastAPI backend or AI Orchestrator.
- Real AI models or agents.
- Supabase database.
- Cloudflare R2 storage.
- Live task execution, real monitoring, or approval workflows.
- Final GLB/GLTF character and room assets.

All agent statuses, percentages, and tasks shown are sample data. The office view is a lightweight CSS isometric placeholder, not the final interactive 3D scene.

## Open locally

Serve this folder with any static HTTP server, then open index.html. For Telegram testing, configure a Telegram bot Mini App URL over HTTPS and validate Telegram init data on the backend before enabling owner actions.

## Planned implementation sequence

1. Finalize visual assets and asset manifest.
2. Build Telegram bot and secure Mini App launch/authentication.
3. Integrate Three.js scene and optimized GLB/GLTF assets.
4. Build FastAPI API, Supabase schema, and task queue.
5. Connect AI Manager, model router, and agent execution.
6. Add real-time monitoring, reports, approval gates, and cost controls.
7. Test on Samsung Galaxy Note20 and refine Lite/Dashboard modes.
