# GigHive Prototype Audit Report

## 1. Project Overview

This repository is an early-stage full-stack startup prototype for a student gig marketplace called `GigHive`.

The product idea appears to be:

- Students sign up, browse gigs, apply, chat with employers, and build a profile/reputation.
- Employers sign up, post gigs, receive applications, message applicants, and monitor hiring analytics.
- Admins moderate gigs and eventually verify users and platform activity.
- A short-video "gig reel" concept is included to make gigs feel more social/discoverable.

The codebase is partially functional, but it is still clearly prototype-stage:

- Some major flows are real and wired end-to-end.
- Some modules are only static UI mockups.
- Some backend/frontend contracts do not match cleanly.
- Several files contain older commented-out implementations kept in place.
- There are route, model, naming, and data-shape inconsistencies that would block production readiness.

## 2. Tech Stack Used

### Frontend

- `React 19.1.0`
- `React Router DOM 7.9.1`
- `Vite 7`
- `Tailwind CSS 4`
- `@tailwindcss/vite`
- `Axios`
- `socket.io-client`
- `lucide-react`
- `jwt-decode` dependency is installed, but current live login code does not actively use it
- `class-variance-authority`, `clsx`, `tailwind-merge` for UI utility composition
- Radix UI packages for reusable headless primitives:
  - `@radix-ui/react-avatar`
  - `@radix-ui/react-checkbox`
  - `@radix-ui/react-progress`
  - `@radix-ui/react-select`
  - `@radix-ui/react-slot`
  - `@radix-ui/react-tabs`

### Backend

- `Node.js`
- `Express 5.1.0`
- `MongoDB`
- `Mongoose 8`
- `jsonwebtoken`
- `bcryptjs`
- `dotenv`
- `cors`
- `socket.io`
- `multer` for file uploads
- `cloudinary` for media storage
- `nodemailer` for OTP email delivery
- `otp-generator`
- `nodemon` for development

### Tooling / Build / Lint

- Vite dev server on port `3000`
- Backend server defaults to port `5001`
- ESLint 9
- React plugin for Vite
- Path alias `@ -> ./src`

## 3. High-Level Architecture

### Frontend structure

- Root SPA entry: `src/main.jsx`
- Global router and auth restore logic: `src/App.jsx`
- Layout system:
  - `src/components/layout/PublicLayout.jsx`
  - `src/components/layout/Header.jsx`
  - `src/components/layout/Footer.jsx`
- Role dashboards:
  - `src/components/dashboards/StudentDashboard.jsx`
  - `src/components/dashboards/EmployerDashboard.jsx`
  - `src/components/dashboards/AdminDashboard.jsx`
- Feature domains:
  - `auth`
  - `student`
  - `employer`
  - `admin`
  - `pages`
  - `ui`

### Backend structure

- Express app bootstrap: `gighive-backend/server.js`
- DB connector: `gighive-backend/config/db.js`
- Feature routes:
  - `routes/user.js`
  - `routes/gig.js`
  - `routes/profile.js`
  - `routes/dashboard.js`
  - `routes/message.js`
  - `routes/conversation.js`
  - `routes/reel.js`
- Controllers:
  - `controllers/user.js`
  - `controllers/gig.js`
  - `controllers/profile.js`
  - `controllers/dashboardController.js`
  - `controllers/reelController.js`
- Models:
  - `user`
  - `gig`
  - `profile`
  - `message`
  - `reel`
  - `applications`
  - `review`

### Communication pattern

- REST APIs for most operations
- `socket.io` for real-time events:
  - application updates
  - dashboard updates
  - chat messages
  - registration/login-related events

## 4. Frontend Implementation Details

### 4.1 App bootstrap and routing

File: `src/App.jsx`

Main methods and state:

- `useState(null)` for `user`
- `useState(null)` for `userType`
- `useEffect(...)` restores session from `localStorage`
- `handleLogin(userData, type)`
  - updates React state
  - persists token, role, id, name, email into `localStorage`
- `handleLogout()`
  - clears React state
  - clears all local storage

Routing behavior:

- Public pages are wrapped in `PublicLayout`
- Login and signup are standalone pages
- Student dashboard is only rendered if `userType === 'student'`
- Employer dashboard is only rendered if `userType === 'employer'`
- Admin dashboard is only rendered if `userType === 'admin'`
- `/dashboard` acts as a role-based redirector

Observations:

- `io` is imported from `socket.io-client` in `App.jsx` but not used
- local auth is purely client-side and token-presence based
- no centralized auth provider/context exists

Progress estimate: `75%`

### 4.2 UI component system

Files under `src/components/ui/*`

What is used:

- `Button` uses `class-variance-authority` via `buttonVariants(...)`
- `Card` family provides standardized card wrappers
- `Tabs` wraps Radix tabs
- `cn(...inputs)` in `utils.js` merges classes using `clsx` + `tailwind-merge`

Important method patterns:

- `Button({ className, variant, size, asChild, ...props })`
  - uses `Slot` when `asChild === true`
  - applies variant-based Tailwind styles
- `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`
  - wrap Radix primitives
  - rely on `data-state` styling

Observations:

- There are many generated UI primitives present that are not yet meaningfully integrated
- this is a standard shadcn/Radix style setup
- the design system exists mostly as infrastructure, not as a fully governed product system

Progress estimate: `80%`

### 4.3 Public marketing pages

Files:

- `src/components/pages/Home.jsx`
- `HowItWorks.jsx`
- `ForStudents.jsx`
- `ForEmployers.jsx`
- `PopularGigs.jsx`
- `AboutUs.jsx`
- `Header.jsx`
- `Footer.jsx`

Behavior:

- Mostly static marketing content
- heavy use of cards, badges, CTA buttons, and icon sections
- `Header` uses `useState(false)` for mobile menu and `useNavigate()` for auth buttons
- `PublicLayout` uses `<Outlet />` to render child page content inside shared layout

Observations:

- These are polished brochure pages, not data-driven pages
- CTA buttons do not consistently connect to real flows

Progress estimate: `85%`

### 4.4 Signup flow

File: `src/components/auth/Signup.jsx`

Main methods:

- `handleInputChange(e)`
- `handleSubmit(e)`
  - validates password match
  - validates terms checkbox
  - sends `POST http://localhost:5001/api/user/register`
  - payload maps `firstName + lastName` into `name`
  - passes selected role as `role`

What it actually does:

- creates student or employer accounts
- shows success or error messages
- resets form on success

Observations:

- this file does not use the main shared `ui` library and instead defines temporary inline components
- no redirect after success
- no company-specific fields for employer signup
- no admin signup path, even though admin routes exist in the frontend

Progress estimate: `65%`

### 4.5 Login + OTP flow

File: `src/components/auth/Login.jsx`

Main methods:

- `handleInputChange(e)`
- `handleCredentialsSubmit(e)`
  - sends login credentials to `/api/user/login`
  - if backend returns `token + user`, it logs in immediately
  - if backend returns `{ success: true }`, it switches to OTP step
- `handleOtpSubmit(e)`
  - sends `email + otp` to `/api/user/verify-otp`
  - validates JWT shape by checking `token.split('.').length === 3`
  - calls parent `onLogin(...)`

Flow logic:

1. Credentials submitted
2. Backend checks password
3. If user already has `otpVerified === true`, token is returned immediately
4. Otherwise OTP is generated and emailed
5. OTP screen is shown
6. OTP verification issues JWT

Observations:

- frontend supports a 2-step login flow
- account type selection exists in UI, but backend login mostly keys off email/password, not role
- the `Tabs` control is rendered with no visible tab triggers in the live version
- no resend OTP flow

Progress estimate: `70%`

### 4.6 Student dashboard area

Entry file: `src/components/dashboards/StudentDashboard.jsx`

Sections routed:

- dashboard
- find gigs
- gig reels
- college gigs
- feed
- collaboration
- messages
- credits
- profile
- settings

#### Student dashboard home

File: `src/components/student/Dashboard.jsx`

Behavior:

- all content is static mock data
- sections include earnings, gigs completed, credits, rating, recent gigs, saved gigs, and achievements

Progress estimate: `35%`

#### Find gigs

File: `src/components/student/FindGigs.jsx`

Main methods:

- `useEffect(fetchGigs, [])`
  - fetches `GET http://localhost:5001/api/gigs`
- `handleApply(gigId)`
  - `POST /api/gigs/:id/apply`
  - sends `{ message: applicationMessage }`
- `toggleExpand(id)`

Important data mismatch:

- frontend searches and displays `gig.skills`
- backend model stores `skillsRequired`
- employer posting screen submits `skills`

Progress estimate: `60%`

#### Gig reels

File: `src/components/student/GigReels.jsx`

Main methods:

- `useEffect(fetchReels, [])`
  - `axios.get('http://localhost:5001/api/reels/feed')`

Backend dependency problems:

- backend server never mounts `/api/reels`
- reel route imports `../models/Reel` but file is `models/reel.js`

Progress estimate: `30%`

#### Feed

File: `src/components/student/Feed.jsx`

Actual issue:

- inside `useEffect`, `fetchFeed()` is commented out
- code calls `fetchGigs()` which is not defined

Progress estimate: `15%`

#### Profile

File: `src/components/student/Profile.jsx`

Main methods:

- `useEffect(fetchProfile, [id])`
  - requests `GET /api/profile/me`
  - ignores route param `id` in practice

Observations:

- route is `/profile/:id`, but backend endpoint only supports current user profile

Progress estimate: `45%`

#### Student messages

File: `src/components/student/Messages.jsx`

Behavior:

- uses hardcoded mock conversation list
- uses socket events `sendMessage` and `receiveMessage`

Mismatch:

- backend uses `send_message` and `receive_message`

Progress estimate: `25%`

#### College gigs

File: `src/components/student/CollegeGigs.jsx`

Main methods:

- `handleFileChange(event)`
  - validates JPG/PNG/PDF and max `5MB`
  - simulates upload using `setTimeout(...)`
- `triggerFileInput()`

Progress estimate: `30%`

#### Collaboration

File: `src/components/student/Collaboration.jsx`

Behavior:

- static teams
- static suggested friends
- no API calls

Progress estimate: `20%`

#### Credits

File: `src/components/student/Credits.jsx`

Behavior:

- static balance
- static recent earnings
- static reward catalog

Progress estimate: `25%`

#### Settings

File: `src/components/student/Settings.jsx`

Behavior:

- form UI exists
- save buttons do not call APIs

Progress estimate: `25%`

### 4.7 Employer dashboard area

Entry file: `src/components/dashboards/EmployerDashboard.jsx`

Sections:

- dashboard
- post gig
- applications
- messages
- plans

#### Employer dashboard analytics view

File: `src/components/employer/Dashboard.jsx`

Main methods:

- `useEffect(...)`
  - builds axios instance
  - injects token with request interceptor
  - opens socket with `auth: { userId }`
  - fetches dashboard data in parallel
- socket listener for `newApplication`
- `loadMoreApplications()`
- `seeLessApplications()`
- `handleViewApplications(gigTitle)`
- `handleViewProfile(studentId)`

Observations:

- this is one of the strongest parts of the prototype
- but there are data naming mismatches:
  - backend model uses `pay`, frontend often expects `budget`
  - backend schema uses statuses `open/in-progress/closed`, analytics code sometimes expects `active`

Progress estimate: `75%`

#### Post gig

File: `src/components/employer/PostGig.jsx`

Main methods:

- `handleSkillToggle(skill)`
- `handleVideoChange(e)`
  - uploads to `POST /api/gigs/upload-reel`
- `triggerVideoInput()`
- `handleSubmit(e)`
  - sends `POST /api/gigs`
- `fetchGigs()`

Important contract problems:

- frontend submits `skills`, `budget`, `budgetType`, `videoUrl`
- backend model expects `skillsRequired`, `pay`, `gigReelUrl`

Progress estimate: `65%`

#### Applications management

File: `src/components/employer/Applications.jsx`

Main methods:

- `useEffect(fetchApplications, [])`
- socket listener for `application_updated`
- `updateStatus(gigTitle, studentId, newStatus)`
- `handleMessageClick(applicant)`

Progress estimate: `80%`

#### Employer messages

File: `src/components/employer/Messages.jsx`

Main methods:

- socket init in `useEffect(...)`
- `fetchConversation()`
  - `axios.get('/api/conversations/:userId')`
- socket listener for `receive_message`
- `handleSendMessage()`
  - emits `send_message`
  - tries to persist with `axios.post('/api/messages', newMessage)`

Important backend mismatches:

- `/api/messages` not mounted in server
- defined route uses `POST /send`, not `POST /`
- `/api/conversations` also not mounted

Progress estimate: `55%`

### 4.8 Admin area

Entry file: `src/components/dashboards/AdminDashboard.jsx`

Sections:

- dashboard
- students
- employers
- gigs

#### Admin dashboard home

File: `src/components/admin/Dashboard.jsx`

Behavior:

- entirely static metrics and health cards

Progress estimate: `25%`

#### Students / Employers admin

Files:

- `src/components/admin/Students.jsx`
- `src/components/admin/Employers.jsx`

Behavior:

- static verification queues
- no backend calls

Progress estimate: `15%`

#### Gigs admin

File: `src/components/admin/Gigs.jsx`

Main methods:

- `useEffect(fetchGigs, [])`
- `handleVerify(id)`
- `handleReject(id)`

Important issue:

- backend `User` model enum only allows `student` and `employer`, not `admin`

Progress estimate: `55%`

## 5. Backend Implementation Details

### 5.1 Server bootstrap

File: `gighive-backend/server.js`

Key functions/processes:

- `dotenv.config()`
- `express.json()` and `express.urlencoded(...)`
- `cors(...)`
- `http.createServer(app)`
- `new Server(server, { cors: ... })`
- `app.set('io', io)`
- `io.use((socket, next) => ...)`
  - reads `socket.handshake.auth.userId`
  - assigns fallback socket id if missing
  - joins room based on user id
- `io.on('connection', ...)`
  - listens for `send_message`
  - emits `receive_message`

Mounted routes:

- `/api/gigs`
- `/api/dashboard`
- `/api/profile`
- `/api/user`

Important omissions:

- `/api/messages` not mounted
- `/api/conversations` not mounted
- `/api/reels` not mounted

Progress estimate: `60%`

### 5.2 Database config

File: `gighive-backend/config/db.js`

Method:

- `connectDB = async () => { ... }`

What it does:

- calls `mongoose.connect(process.env.MONGO_URI)` twice
- performs `User.updateMany({}, { $set: { otpVerified: true } })`

This is a major prototype shortcut/problem.

Progress estimate: `40%`

### 5.3 Auth middleware

File: `gighive-backend/middleware/user.js`

Main methods:

- `auth(req, res, next)`
- `verifyRole(requiredRole)`
- wrappers:
  - `verifyAdmin`
  - `verifyEmployer`
  - `verifyStudent`

Progress estimate: `80%`

### 5.4 User auth controller

File: `gighive-backend/controllers/user.js`

Methods:

- `register(req, res)`
- `login(req, res)`
- `verifyOtp(req, res)`

What they do:

- password hashing with bcrypt
- user creation
- blank profile creation
- OTP generation and email sending
- JWT signing
- socket event emission

Progress estimate: `75%`

### 5.5 Gig controller

File: `gighive-backend/controllers/gig.js`

Methods:

- `createGig`
- `getAllGigs`
- `getGigById`
- `verifyGig`
- `rejectGig`
- `getAllGigsAdmin`
- `applyToGig`
- `updateApplicationStatus`

Observations:

- application flow is one of the stronger backend flows
- gig title is used as an identifier in update-status, which is fragile

Progress estimate: `80%`

### 5.6 Gig routes

File: `gighive-backend/routes/gig.js`

Implemented endpoints:

- `GET /applications`
- `PUT /update-status`
- `POST /`
- `GET /`
- `PUT /:id/verify`
- `PUT /:id/reject`
- `GET /all`
- `POST /upload-reel`
- `POST /:id/apply`
- `GET /:id`

Issue:

- update-status logic exists both inline in the route file and again in the controller export

Progress estimate: `70%`

### 5.7 Profile controller and routes

Files:

- `controllers/profile.js`
- `routes/profile.js`

Methods:

- `getCurrentProfile`
- `createOrUpdateProfile`

Routes:

- `GET /me`
- `POST /`

Progress estimate: `70%`

### 5.8 Dashboard controller/service

Files:

- `controllers/dashboardController.js`
- `services/dashboardService.js`

Controller methods:

- `getStats`
- `getActiveGigs`
- `getRecentApplications`
- `getAnalytics`
- `updateGig`

Important mismatch:

- some logic uses gig status `'active'`
- gig schema enum is `'open' | 'in-progress' | 'closed'`

Progress estimate: `65%`

### 5.9 Messaging backend

Files:

- `routes/message.js`
- `routes/conversation.js`
- `models/message.js`

Methods:

- `POST /send`
- `GET /:userId`

Observations:

- route logic exists
- server never mounts these routes
- employer frontend posts to `/api/messages`, but route expects `/api/messages/send`

Progress estimate: `45%`

### 5.10 Reels / media backend

Files:

- `routes/reel.js`
- `controllers/reelController.js`
- `services/mediaUploader.js`
- `services/storageService.js`
- `models/reel.js`

Actual problems:

- route imports `../models/Reel` but file is `reel.js`
- server does not mount reel routes
- there is another reel-related file accidentally placed in frontend: `src/components/student/ReelController.jsx`

Progress estimate: `25%`

### 5.11 Mailer

File: `gighive-backend/config/mailer.js`

Method:

- `sendOTPEmail(email, otp)`

Progress estimate: `75%`

## 6. Data Models and Their Intended Use

### User model

File: `gighive-backend/models/user.js`

Fields:

- `name`
- `email`
- `password`
- `role`
- `avatar`
- `createdAt`
- `otp`
- `otpExpires`
- `otpVerified`

Issue:

- enum only allows `student` and `employer`
- frontend and middleware also use `admin`

### Profile model

File: `gighive-backend/models/profile.js`

Fields:

- `user`
- `university`
- `major`
- `skills`
- `credits`
- `companyName`
- `industry`
- `companyDescription`

### Gig model

File: `gighive-backend/models/gig.js`

Fields:

- `employer`
- `title`
- `description`
- `category`
- `skillsRequired`
- `location`
- `duration`
- `pay`
- `status`
- embedded `applications`
- `featured`
- `urgent`
- `collegeSpecific`
- `colleges`
- `gigReelUrl`
- `likes`
- `comments`
- `verified`
- `rejected`

### Message model

File: `gighive-backend/models/message.js`

Fields:

- `senderId`
- `receiverId`
- `content`
- `timestamp`

### Reel model

File: `gighive-backend/models/reel.js`

Fields:

- `user`
- `title`
- `mediaUrl`
- `publicId`
- `createdAt`

### Application model

File: `gighive-backend/models/applications.js`

Use:

- appears to be an older standalone application model
- current gig flow uses embedded `gig.applications`

### Review model

File: `gighive-backend/models/review.js`

Use:

- future reputation / rating system
- not yet integrated into active routes/controllers

## 7. Main Product Processes and How They Work

### Process A: User registration

- Frontend signup form sends `POST /api/user/register`
- Backend `register()` hashes password, creates user/profile, emits event, returns JWT

Current completeness: `65%`

### Process B: Login with OTP

- Frontend moves from credentials step to OTP step
- Backend `login()` and `verifyOtp()` manage OTP issue and JWT issuance

Current completeness: `70%`

### Process C: Employer posts gig

- Frontend `PostGig.handleSubmit()`
- Backend `createGig()`

Current completeness: `65%`

### Process D: Student browses gigs

- Frontend `FindGigs.useEffect(fetchGigs)`
- Backend `getAllGigs()`

Current completeness: `70%`

### Process E: Student applies to gig

- Frontend `FindGigs.handleApply(gigId)`
- Backend `applyToGig()`

Current completeness: `80%`

### Process F: Employer reviews applications

- Frontend applications page fetches and updates statuses
- Backend serves employer applications and update-status flow

Current completeness: `80%`

### Process G: Employer dashboard analytics

- Frontend dashboard fetches stats, gigs, apps, analytics
- Backend dashboard controller/service computes summaries

Current completeness: `75%`

### Process H: Messaging

- Frontend exists
- backend persistence routes exist
- route mounting is incomplete

Current completeness: `45%`

### Process I: Reels

- Upload/display concept exists
- backend mounting/import problems prevent clean operation

Current completeness: `25%`

### Process J: Admin moderation

- gig moderation page is partly connected
- other admin pages are mostly mock

Current completeness: `55%`

## 8. Section-by-Section Completion Estimate

| Section | Estimated Completion |
|---|---:|
| Overall Prototype | 58% |
| Frontend Architecture | 75% |
| UI Component Foundation | 80% |
| Public Marketing Site | 85% |
| Signup | 65% |
| Login / OTP | 70% |
| Student Dashboard Home | 35% |
| Find Gigs | 60% |
| Gig Application Flow | 80% |
| Gig Reels | 30% |
| Student Feed | 15% |
| Student Profile | 45% |
| Student Messaging | 25% |
| College Verification / College Gigs | 30% |
| Collaboration | 20% |
| Credits | 25% |
| Settings | 25% |
| Employer Dashboard | 75% |
| Post Gig | 65% |
| Employer Applications | 80% |
| Employer Messaging | 55% |
| Admin Dashboard | 25% |
| Admin Gigs Moderation | 55% |
| Admin Student/Employer Moderation | 15% |
| Backend Core Server | 60% |
| Auth Middleware | 80% |
| User Auth Controller | 75% |
| Gig APIs | 80% |
| Profile APIs | 70% |
| Dashboard Analytics APIs | 65% |
| Messaging APIs | 45% |
| Reels APIs | 25% |
| Database Modeling | 60% |

## 9. Major Inconsistencies and Risks

- Admin role is used in frontend and middleware, but not allowed in `User` schema enum
- reel model file naming/import casing is inconsistent
- `message` and `conversation` routes exist but are not mounted
- `reels` routes exist but are not mounted
- frontend `skills` vs backend `skillsRequired`
- frontend `budget` vs backend `pay`
- frontend `videoUrl` vs backend `gigReelUrl`
- analytics code checks `active` while gig schema uses `open`
- student messages use `sendMessage`/`receiveMessage`, backend uses `send_message`/`receive_message`
- DB bootstrap force-enables `otpVerified` for all users

## 10. Final Assessment

This is not an empty mockup. It already has a real full-stack skeleton and a few meaningful end-to-end flows:

- registration/login
- employer gig posting
- student gig application
- employer application review
- partial analytics/dashboarding

Strongest area:

- employer workflow around gigs and applications

Weakest areas:

- student social/productivity features
- messaging integration
- reels integration
- admin verification systems
- data contract consistency across frontend and backend

Overall assessment:

- UX/demo readiness: `70%`
- engineering/system readiness: `50%`
- production readiness: `25%`

