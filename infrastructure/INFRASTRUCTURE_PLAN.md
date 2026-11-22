# INFRASTRUCTURE PLAN

# AI OPERATIONS HQ

**Version:** 1.1  
**Status:** Planning  
**Owner:** barokah-star

---

## 1. PURPOSE

Define the infrastructure required to operate PRB AI Company and Nara Quiet Studio using shared technology.

Infrastructure must be modular, scalable, cost-efficient, secure, and capable of growing from free tools to production-grade systems.

---

## 2. INFRASTRUCTURE LAYERS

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

## 3. CLOUD INFRASTRUCTURE

### Main Cloud Account

One central cloud infrastructure will support both companies.

Shared infrastructure:

- Main server
- Database infrastructure
- Automation
- Storage infrastructure
- AI integrations
- Compute workers
- Monitoring
- Backup systems

Company separation will be implemented logically through:

- Separate workspaces
- Projects
- Folder structures
- Permissions
- Database separation where required
- Company-specific configurations
- Access control

Shared infrastructure does not mean shared company data.

PRB AI Company and Nara Quiet Studio must maintain separate business data, projects, assets, memories, permissions, and operational contexts.

---

## 4. MAIN SERVER

### Responsibilities

- Run the backend
- Run Telegram integration
- Run orchestration services
- Manage task queues
- Manage database connections
- Coordinate AI agents
- Monitor workflows
- Manage system services

The main server must operate independently from the owner's personal devices.

The owner's phone and tablet are control interfaces, not primary infrastructure.

---

## 5. AUTOMATION ENGINE

### Primary Candidate

- n8n

### Responsibilities

- Telegram triggers
- Workflow automation
- API integration
- Notifications
- Task scheduling
- Approval workflows
- Error handling
- Retry mechanisms
- Workflow monitoring

Automation must be modular and capable of being expanded or replaced.

---

## 6. BACKEND

### Primary Candidates

- Python
- FastAPI

### Responsibilities

- Task management
- Project management
- AI Model Router
- File management
- Version management
- Agent coordination
- Approval system
- Cost tracking
- API services
- System integrations

---

## 7. DATABASE

### Primary Candidate

- PostgreSQL

### Data Stored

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
- System configuration

Media files must be stored separately from the primary database.

---

## 8. SHARED STORAGE

### Primary Candidate

- Cloudflare R2

### Storage Requirements

- Raw footage
- Generated assets
- Project files
- Intermediate renders
- Final outputs
- Archives
- Backups

### Storage Structure

PRB/

NARA_QUIET/

SHARED_ASSETS/

SYSTEM/

ARCHIVE/

Company-specific assets must remain separated.

Shared assets may only be accessed by authorized workspaces.

Storage must be scalable without requiring migration of the entire infrastructure.

---

## 9. AI PROVIDERS

The system must support multiple AI providers.

### Provider Categories

- General reasoning
- Text generation
- Vision
- Image generation
- Video generation
- Speech generation
- Speech recognition
- Coding
- Specialized AI services

The system must avoid dependency on a single provider.

New providers must be addable without redesigning the entire infrastructure.

---

## 10. AI MODEL ROUTER

### Responsibilities

- Select AI models
- Select providers
- Evaluate task requirements
- Control API costs
- Manage quotas
- Support fallback providers
- Monitor performance

### Routing Factors

- Task type
- Quality requirements
- Speed
- Cost
- Availability
- Context requirements
- Provider capability
- Reliability

---

## 11. CPU WORKERS

CPU workers handle:

- FFmpeg processing
- Video transcoding
- File conversion
- Subtitle processing
- Audio processing
- Thumbnail generation
- Batch operations
- General computational tasks

Workers may operate independently from the main server.

---

## 12. GPU WORKERS

GPU workers handle tasks requiring accelerated computation.

### Potential Workloads

- AI image generation
- AI video generation
- Image upscaling
- AI model inference
- Experimental models
- Character consistency systems
- Specialized AI workloads

GPU infrastructure should preferably be activated on demand.

Avoid paying for idle GPU capacity.

---

## 13. VIDEO PROCESSING

### Primary Engine Candidate

- FFmpeg

### Capabilities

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

## 14. COMPUTE STRATEGY

Infrastructure should support:

- Always-on core services
- On-demand workers
- CPU processing
- GPU processing
- Parallel tasks
- Queue-based execution
- Independent worker scaling

The system must minimize idle compute costs.

---

## 15. BACKUP STRATEGY

### Critical

- Database
- System configuration
- Secrets backup strategy
- Approved final files
- World Bible
- Brand assets
- Critical project information

### Important

- Project files
- Raw footage
- Generated assets
- Audio
- Production assets

### Temporary

- Preview renders
- Cache
- Intermediate outputs
- Temporary processing files

Backups must be tested periodically.

Critical systems must have a recovery procedure.

---

## 16. MONITORING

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
- System uptime

Notifications should be delivered through Telegram.

---

## 17. SECURITY

### Requirements

- Secure API credentials
- Environment variables
- Access control
- Role-based permissions
- Company data separation
- Audit logs
- Backup protection
- Spending limits
- Approval gates
- Secure communication

Agents must only access resources required for their assigned tasks.

Sensitive actions must require appropriate authorization.

---

## 18. COST CONTROL

Infrastructure must support:

- Monthly budgets
- Project budgets
- AI provider budgets
- GPU spending limits
- Storage alerts
- Usage monitoring
- Cost reports
- Spending approval

Upgrade decisions must be based on actual bottlenecks and operational requirements.

Paid infrastructure must not be activated without appropriate authorization.

---

## 19. UPGRADE PATH

### Phase 0: Free Prototype

- Free hosting where available
- Free AI tiers
- GitHub
- Local development
- Basic automation
- Manual workflows

### Limitations

- Quotas
- Sleeping services
- Limited storage
- No guaranteed uptime
- Limited compute
- Restricted automation

---

### Phase 1: Starter Infrastructure

- Small VPS
- Persistent database
- Basic automation
- Shared cloud storage
- Basic AI API budget
- Essential monitoring

---

### Phase 2: Growth

- Larger server
- Dedicated workers
- Expanded storage
- Multiple AI providers
- Advanced workflows
- Improved monitoring
- Increased automation

---

### Phase 3: Production

- Multiple workers
- On-demand GPU
- Advanced monitoring
- High reliability
- Automated backups
- Parallel production
- Improved recovery systems
- Scalable infrastructure

---

## 20. INFRASTRUCTURE PRINCIPLES

1. Shared infrastructure for both companies.
2. Separate company workspaces and data.
3. Modular services.
4. Provider-independent architecture.
5. Storage independent from compute.
6. On-demand GPU.
7. Cost-conscious scaling.
8. Security by design.
9. Mobile-first control.
10. Upgrade only when required.
11. Avoid unnecessary infrastructure complexity.
12. Maintain owner control over critical operations.

---

## 21. CURRENT STATUS

**Status:** Planning

No production infrastructure has been deployed.

Infrastructure implementation will begin with the free prototype phase and expand gradually.

The system will prioritize experimentation, validation, cost efficiency, security, and gradual upgrades.
