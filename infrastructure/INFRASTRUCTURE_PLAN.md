INFRASTRUCTURE PLAN

AI OPERATIONS HQ

Version: 1.0
Status: Planning
Owner: barokah-star

---

1. PURPOSE

Define the infrastructure required to operate PRB AI Company and Nara Quiet Studio using shared technology.

Infrastructure must be modular, scalable, cost-efficient, and capable of growing from free tools to production-grade systems.

---

2. INFRASTRUCTURE LAYERS

The infrastructure consists of:

1. Cloud Hosting
2. Main Server
3. Automation
4. Database
5. Shared Storage
6. AI Providers
7. AI Model Router
8. CPU Workers
9. GPU Workers
10. Video Processing
11. Backup
12. Monitoring
13. Security

---

3. CLOUD INFRASTRUCTURE

Main Cloud Account

One central cloud infrastructure will support both companies.

Shared infrastructure:

- Main server
- Database
- Automation
- Storage
- AI integrations
- Compute workers
- Monitoring
- Backup

Company separation will be implemented logically through projects, folders, permissions, and databases.

---

4. MAIN SERVER

Responsibilities:

- Run the backend
- Run Telegram integration
- Run orchestration services
- Manage task queue
- Manage database connections
- Coordinate AI agents
- Monitor workflows

The main server must be independent from the owner's personal devices.

---

5. AUTOMATION ENGINE

Primary candidate:

- n8n

Responsibilities:

- Telegram triggers
- Workflow automation
- API integration
- Notifications
- Task scheduling
- Approval workflows
- Error handling
- Retry mechanisms

Automation must be modular.

---

6. BACKEND

Primary candidate:

- Python
- FastAPI

Responsibilities:

- Task management
- Project management
- AI Model Router
- File management
- Version management
- Agent coordination
- Approval system
- Cost tracking
- API services

---

7. DATABASE

Primary candidate:

- PostgreSQL

Stores:

- Projects
- Tasks
- Users
- Agents
- Workflows
- Asset metadata
- File references
- Versions
- Approval records
- AI usage
- Cost records
- Logs

Media files must be stored separately.

---

8. SHARED STORAGE

Primary candidate:

- Cloudflare R2

Storage must support:

- Raw footage
- Generated assets
- Project files
- Intermediate renders
- Final outputs
- Archives
- Backups

Storage structure:

PRB/

NARA_QUIET/

SHARED_ASSETS/

SYSTEM/

ARCHIVE/

Storage must be scalable without requiring migration of the entire infrastructure.

---

9. AI PROVIDERS

The system must support multiple AI providers.

Provider categories:

- General reasoning
- Text generation
- Vision
- Image generation
- Video generation
- Speech generation
- Speech recognition
- Coding

The system must avoid dependency on a single provider.

---

10. AI MODEL ROUTER

Responsibilities:

- Select AI models
- Select providers
- Evaluate task requirements
- Control API costs
- Manage quotas
- Support fallback providers
- Monitor performance

Routing factors:

- Task type
- Quality requirements
- Speed
- Cost
- Availability
- Context requirements

---

11. CPU WORKERS

CPU workers handle:

- FFmpeg processing
- Video transcoding
- File conversion
- Subtitle processing
- Audio processing
- Thumbnail generation
- Batch operations

Workers may operate independently from the main server.

---

12. GPU WORKERS

GPU workers handle tasks requiring accelerated computation.

Potential workloads:

- AI image generation
- AI video generation
- Image upscaling
- AI model inference
- Experimental models
- Character consistency systems

GPU infrastructure should preferably be activated on demand.

Avoid paying for idle GPU capacity.

---

13. VIDEO PROCESSING

Primary engine candidate:

- FFmpeg

Capabilities:

- Cutting
- Trimming
- Merging
- Cropping
- Resizing
- Aspect ratio conversion
- Subtitles
- Audio mixing
- Transitions
- Speed adjustment
- Color processing
- Watermarks
- Rendering

The AI determines the editing plan.

FFmpeg executes the technical operations.

---

14. COMPUTE STRATEGY

Infrastructure should support:

- Always-on core services
- On-demand workers
- CPU processing
- GPU processing
- Parallel tasks
- Queue-based execution

The system must minimize idle compute costs.

---

15. BACKUP STRATEGY

Backup categories:

Critical

- Database
- System configuration
- Secrets backup strategy
- Approved final files
- World Bible
- Brand assets

Important

- Project files
- Raw footage
- Generated assets
- Audio

Temporary

- Preview renders
- Cache
- Intermediate outputs

Backups must be tested periodically.

---

16. MONITORING

Monitor:

- Server health
- CPU usage
- RAM usage
- Disk usage
- Storage usage
- Workflow status
- AI API usage
- Costs
- Worker availability
- Errors
- Queue length

Notifications should be delivered through Telegram.

---

17. SECURITY

Requirements:

- Secure API credentials
- Environment variables
- Access control
- Role-based permissions
- Company data separation
- Audit logs
- Backup protection
- Spending limits
- Approval gates

Agents must only access resources required for their assigned tasks.

---

18. COST CONTROL

Infrastructure must support:

- Monthly budgets
- Project budgets
- AI provider budgets
- GPU spending limits
- Storage alerts
- Usage monitoring

Upgrade decisions must be based on actual bottlenecks.

---

19. UPGRADE PATH

Phase 0: Free Prototype

- Free hosting where available
- Free AI tiers
- GitHub
- Local development
- Basic automation

Limitations:

- Quotas
- Sleeping services
- Limited storage
- No guaranteed uptime
- Limited compute

Phase 1: Starter Infrastructure

- Small VPS
- Persistent database
- Basic automation
- Shared cloud storage
- Basic AI API budget

Phase 2: Growth

- Larger server
- Dedicated workers
- Expanded storage
- Multiple AI providers
- Advanced workflows

Phase 3: Production

- Multiple workers
- On-demand GPU
- Advanced monitoring
- High reliability
- Automated backups
- Parallel production

---

20. INFRASTRUCTURE PRINCIPLES

1. Shared infrastructure for both companies.
2. Separate company workspaces.
3. Modular services.
4. Provider-independent architecture.
5. Storage independent from compute.
6. On-demand GPU.
7. Cost-conscious scaling.
8. Security by design.
9. Mobile-first control.
10. Upgrade only when required.

---

21. CURRENT STATUS

Status: Planning

No production infrastructure has been deployed.

Infrastructure implementation will begin with the free prototype phase and expand gradually.
