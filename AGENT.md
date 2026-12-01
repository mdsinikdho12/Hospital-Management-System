# Hospital Management System (HMS) — Agent Implementation Guide

এই ফাইলটি `Hospital Management System (HMS).md`-এ থাকা requirements-কে বর্তমান repository-র file structure অনুযায়ী বাস্তবায়নের নির্দেশনা। কোনো feature বানানোর আগে এই guide এবং source specification পড়ুন। Feature-গুলো ধাপে ধাপে implement করুন; একবারে পুরো application তৈরি করবেন না।

## 1. Project-এর বর্তমান অবস্থা

- `server/`-এ Node.js, Express, Mongoose, JWT, Joi এবং প্রয়োজনীয় কিছু middleware package ইতিমধ্যে আছে।
- `server/src/app.js`-এ Express app, Helmet, CORS, JSON parser, Morgan এবং root/health endpoint আছে।
- `server/src/server.js` এখন app import করে HTTP server চালায়। MongoDB connection এখনো startup flow-তে যুক্ত হয়নি।
- `server/src/routes/authRoute.js` এবং `server/src/routes/doctorRoute.js` খালি।
- `server/src/config/`, `controllers/`, `middleware/`, `models/`, `utils/` directory আছে, কিন্তু HMS implementation files এখনো নেই।
- `server/seed.js` খালি।
- `client/` directory বর্তমানে খালি; React/Vite application এখনো তৈরি হয়নি।
- Backend health endpoint এখন `/api/health`; specification-এর final API prefix `/api/v1`। API যোগ করার সময় versioned route ব্যবহার করুন, health route-টিও স্পষ্টভাবে versioned করুন বা backward-compatible alias রাখুন।

উপরের অবস্থা বদলে গেলে আগে repository-র বর্তমান ফাইল দেখে নিন। বিদ্যমান user changes মুছবেন না।

## 2. কাজের নিয়ম

1. Specification-এর feature ও API contract অনুসরণ করুন; response-এ password বা secret ফেরত দেবেন না।
2. ESM project হওয়ায় local JavaScript import-এ `.js` extension লিখুন, যেমন `import User from '../models/User.js'`।
3. বিদ্যমান dependency ব্যবহার করুন। নতুন package কেবল feature-টির প্রয়োজন হলে যোগ করুন এবং সঠিক folder-এর manifest-এ যোগ করুন।
4. Controller-এ business logic, route-এ URL/middleware mapping, model-এ schema/index, middleware-এ cross-cutting request handling রাখুন।
5. Async controller errors centralized error middleware-এ forward করুন। Invalid input, unauthenticated, forbidden, not-found, conflict এবং server error আলাদা করে উপযুক্ত status code ও standard response দিন।
6. API response shape-ийг ধারাবাহিক রাখুন:
   - Success: `{ "success": true, "data": ... }`
   - Error: `{ "success": false, "message": "..." }`
   - Login/register-এর response-এ `token` এবং প্রয়োজনীয় safe user fields থাকবে।
7. List API-তে pagination এবং প্রয়োজনীয় filter implement করুন। Query parameter-গুলো validate ও সীমাবদ্ধ করুন।
8. Patient/medical data-তে role check ছাড়াও record ownership check বাধ্যতামূলক।
9. Password hash, JWT, CORS origin, request validation, appointment state transition এবং double-booking safety-তে shortcut নেবেন না।
10. প্রতিটি phase শেষে নিচের validation চালান। কাজের বাইরে থাকা unrelated code পরিবর্তন করবেন না।

## 3. লক্ষ্য folder ও file map

### Backend — `server/src/`

```text
config/
  db.js                    MongoDB connection
controllers/
  auth.controller.js       Registration, login, current user, password
  admin.controller.js      Admin dashboard, reports, export
  user.controller.js       Admin user management
  doctor.controller.js     Doctor CRUD, slots, doctor dashboard
  patient.controller.js    Patient CRUD, search, patient dashboard
  appointment.controller.js Booking, history, status, cancellation
  record.controller.js     Medical record CRUD/history
middleware/
  auth.js                  JWT authentication, role authorization
  error.js                 Central error handler, not-found handler if needed
  validate.js              Joi validation middleware
models/
  User.js
  Patient.js
  Doctor.js
  Appointment.js
  MedicalRecord.js
  Counter.js               Race-safe sequential patient ID generation, if used
routes/
  auth.routes.js
  admin.routes.js
  user.routes.js
  doctor.routes.js
  patient.routes.js
  appointment.routes.js
  record.routes.js
utils/
  generatePatientId.js     Only if ID generation is kept outside a model/service
  asyncHandler.js          Optional; use only if it simplifies existing patterns
  pdf.js                   Add when PDF export is implemented
app.js                     Middleware and /api/v1 route mounting
server.js                  Load env, connect DB, then listen
```

Use one consistent route filename convention. Prefer the `.routes.js` names above; if keeping existing `authRoute.js`/`doctorRoute.js`, rename/import them consistently rather than maintaining duplicate route files.

### Frontend — `client/`

প্রথমে `client/`-এ Vite React app তৈরি করুন। তারপর specification অনুসারে:

```text
src/
  api/axios.js
  context/AuthContext.jsx
  routes/ProtectedRoute.jsx
  components/                Shared forms, table, search, loader, modal, cards
  layouts/
    AdminLayout.jsx
    DoctorLayout.jsx
    PatientLayout.jsx
  pages/
    auth/Login.jsx
    auth/Register.jsx
    admin/Dashboard.jsx
    admin/Doctors.jsx
    admin/Users.jsx
    admin/Patients.jsx
    admin/Appointments.jsx
    admin/Reports.jsx
    doctor/Dashboard.jsx
    doctor/Appointments.jsx
    doctor/Patients.jsx
    patient/Dashboard.jsx
    patient/BookAppointment.jsx
    patient/Appointments.jsx
    patient/MedicalHistory.jsx
    common/Profile.jsx
    common/ChangePassword.jsx
  App.jsx
  main.jsx
```

Project-এ একবারে একটিই styling system নিন (Tailwind CSS অথবা MUI)। State management-এর জন্য Context যথেষ্ট না হলে তবেই Redux যোগ করুন।

## 4. Backend wiring ও environment

### `server/src/config/db.js`

- `mongoose.connect(process.env.MONGO_URI)` দিয়ে database connect করুন।
- Missing `MONGO_URI` বা connection failure হলে error স্পষ্টভাবে log করে startup fail করুন; DB ছাড়া server-কে সফলভাবে ready দেখাবেন না।

### `server/src/server.js`

- `dotenv/config` load করুন।
- `connectDB()` সফল হওয়ার পরেই `app.listen(...)` করুন।
- Port হবে `process.env.PORT || 5000`।
- Startup error হলে process-কে failure status-এ শেষ করুন; empty catch বা success-shaped fallback নয়।

### `server/src/app.js`

- Middleware order: Helmet, configured CORS, JSON parser (প্রয়োজনে size limit), Morgan, routes, not-found/error handling।
- CORS-এ `CLIENT_URL` environment variable ব্যবহার করুন; development-এ প্রয়োজন হলে explicit localhost origin support দিন।
- Routes mount করুন:
  - `/api/v1/auth`
  - `/api/v1/admin`
  - `/api/v1/users`
  - `/api/v1/doctors`
  - `/api/v1/patients`
  - `/api/v1/appointments`
  - `/api/v1/records`
- Health endpoint যেমন `/api/v1/health` রাখুন; DB health অন্তর্ভুক্ত করলে DB state সত্যিই পরীক্ষা করতে হবে।
- `cors` middleware-কে `app.use(cors())` বা configured `cors({...})` হিসেবে call করতে হবে; `app.use(cors)` নয়।

### Environment files

Backend startup project root-এর `.env` load করে। Root-এ `.env.example` রাখুন, কিন্তু কোনো real secret commit করবেন না:

```dotenv
PORT=5000
MONGO_URI=mongodb://localhost:27017/hms
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

`client/.env.example`-এ প্রয়োজন হলে:

```dotenv
VITE_API_URL=http://localhost:5000/api/v1
```

`.env`, credentials এবং production secrets Git-এ যোগ করবেন না। `.gitignore`-এ environment files এবং `node_modules` উপেক্ষিত আছে কি না যাচাই করুন।

## 5. Data model implementation

সব schema-তে প্রয়োজনমতো timestamps, enum, required validation, indexes এবং safe field selection নির্ধারণ করুন।

### `models/User.js`

- Fields: `name`, unique lowercase `email`, optional unique `username`, `password`, `phone`, `role`, `isActive`।
- `role`: `admin | doctor | patient`; self-registration-এ role client থেকে নেবেন না, সবসময় `patient` হবে।
- Password select-by-default বন্ধ রাখুন এবং save-এর আগে bcrypt দিয়ে hash করুন।
- Existing hash unmodified থাকলে আবার hash করবেন না।
- Password compare-এর method/service দিন; API response-এ password কখনো পাঠাবেন না।

### `models/Patient.js`

- `user` unique reference, unique `patientId`, `dateOfBirth`, `gender`, `bloodGroup`, `address`, `emergencyContact`, `allergies`।
- `patientId` format হবে `PAT-000001`-এর মতো।
- Concurrent registration-এ duplicate ID ঠেকাতে শুধু `countDocuments() + 1` ব্যবহার করবেন না। Atomic counter (যেমন `Counter` model + `$inc`) বা সমতুল্য race-safe পদ্ধতি ব্যবহার করুন।
- Patient account ও patient profile একসাথে তৈরি হলে failure/rollback behaviour বিবেচনা করুন; সম্ভব হলে MongoDB transaction ব্যবহার করুন এবং environment transaction support না করলে পরিষ্কারভাবে handle করুন।

### `models/Doctor.js`

- `user` reference; `specialization`, `qualification`, `experienceYears`, `consultationFee`, `schedule`, `status`।
- Schedule item: `day`, `startTime`, `endTime`, `slotDuration`; সময় ও duration validate করুন।
- `status`: `active | inactive`; inactive doctor-এর নতুন booking বন্ধ থাকবে।

### `models/Appointment.js`

- `patient`, `doctor`, `date`, `timeSlot`, `reason`, `status`; timestamps।
- Status: `pending | confirmed | rejected | completed | cancelled`।
- Doctor/date/slot-এ একই সময়ে একাধিক active booking যেন না হয়।
- Specification-এর সাধারণ unique index সব status-এ slot আটকে দিতে পারে, ফলে cancelled/rejected appointment-এর slot আর বুক করা যাবে না। Rebooking behaviour ঠিক রাখতে active reservation-কে atomicভাবে enforce করুন (যেমন supported partial unique index যাচাই করে, অথবা reservation collection/transaction ব্যবহার করে)। Concurrent booking-ও test করুন।
- Date-কে consistent day boundary/timezone নিয়মে normalize করুন; শুধু string date-এর naive comparison নয়।

### `models/MedicalRecord.js`

- `patient`, `doctor`, `appointment`, `diagnosis`, `symptoms`, `prescription[]`, `tests[]`, `notes`।
- Appointment-based record তৈরি হলে appointment-টি completed এবং সংশ্লিষ্ট doctor/patient সঠিক কি না যাচাই করুন।
- Record access-এর ক্ষেত্রে Admin সব, Patient নিজের, Doctor কেবল নিজের চিকিৎসা করা patient/appointment-এর record দেখতে বা edit করতে পারবেন।

## 6. Auth, validation, error handling

### `middleware/auth.js`

- `Authorization: Bearer <token>` header validate করে JWT verify করুন।
- `JWT_SECRET` অনুপস্থিত হলে token verification bypass করবেন না।
- Token থেকে user ID নিয়ে database user fetch করুন; user নেই বা `isActive` false হলে 401।
- `authorize(...roles)` middleware দিয়ে role allowlist enforce করুন।
- Invalid/expired token-এ 401, valid token কিন্তু role অনুমোদিত নয় হলে 403।
- Password hash select করে request user object-এ রাখবেন না।

### `middleware/validate.js`

- Joi schema দিয়ে `body`, `params`, এবং `query` validate করার reusable middleware দিন।
- Validation error-কে 400 response-এ রূপান্তর করুন; stack trace/secret পাঠাবেন না।
- Joi options ও sanitization এমনভাবে ব্যবহার করুন যাতে অজানা input silently trusted না হয়।

### `middleware/error.js`

- Central handler-এ known validation, duplicate key, cast/not-found এবং unexpected error আলাদা করে map করুন।
- Standard error response দিন; production-এ stack trace client-কে দেখাবেন না।
- Express 5 async error behaviour ব্যবহার করলেও handler রাখুন; controller-এ silent catch নয়।

## 7. API implementation checklist

সব route-এ প্রযোজ্য role এবং ownership backend-এ enforce করতে হবে। Frontend-এর route protection নিরাপত্তার বিকল্প নয়।

### Authentication — `auth.routes.js`, `auth.controller.js`

| Method | Path | Access | কাজ |
|---|---|---|---|
| POST | `/register` | Public | Patient user + profile তৈরি; patient ID ফেরত |
| POST | `/login` | Public | Email/username + password যাচাই; JWT এবং safe user ফেরত |
| GET | `/me` | Authenticated | বর্তমান user/profile তথ্য |
| PUT | `/change-password` | Authenticated | পুরোনো password যাচাই করে নতুন password hash |
| POST | `/forgot-password` | Optional | Email reset workflow; email provider/config থাকলে |
| POST | `/reset-password/:token` | Optional | Expiring, one-use reset token যাচাই |

Forgot/reset password optional। Email delivery বাস্তবায়িত না থাকলে endpoint-কে ভুয়া success দেখাবেন না।

### Admin — `admin.routes.js`, `admin.controller.js`

- `GET /dashboard`: doctor/patient count, আজকের appointment, pending appointment।
- `GET /reports/appointments`: date range/status/doctor filter।
- `GET /reports/doctors`: doctor-wise data।
- `GET /reports/patients`: registration data/date filter।
- `GET /reports/export?type=pdf|csv`: কেবল সমর্থিত format; response content-type ও filename ঠিক করুন।
- PDF/CSV dependency feature শুরু করার সময়ই যোগ করুন, আগে নয়।

### Users — `user.routes.js`, `user.controller.js`

- Admin-only: `GET /`, `GET /:id`, `PUT /:id`, `PATCH /:id/status`, `DELETE /:id`।
- Pagination/filter support করুন। Admin-কে নিজেকে এমনভাবে disable/delete করতে দেবেন না যাতে সিস্টেমে কোনো admin না থাকে।
- Role change-এ valid role ও doctor/patient profile consistency যাচাই করুন।

### Doctors — `doctor.routes.js`, `doctor.controller.js`

- `POST /`: Admin doctor user ও doctor profile তৈরি করবেন।
- `GET /`, `GET /:id`: authenticated/public policy specification অনুযায়ী; inactive doctor-এর private details ফাঁস নয়।
- `PUT /:id`: Admin অথবা সংশ্লিষ্ট Doctor; doctor নিজের role বা অন্য user data বদলাতে পারবেন না।
- `DELETE /:id`: Admin; appointment/history reference থাকলে safe behaviour নির্ধারণ করুন, history ভেঙে ফেলা hard delete নয়।
- `GET /:id/slots?date=YYYY-MM-DD`: weekday schedule থেকে slot বানিয়ে active reservations বাদ দিন।
- `GET /me/dashboard`: Doctor-এর নিজস্ব appointment ও patient stats।
- Schedule parsing-এ invalid date, past date, timezone এবং `startTime < endTime` যাচাই করুন।

### Patients — `patient.routes.js`, `patient.controller.js`

- `POST /`: Admin/Doctor; patient registration-এর সঙ্গে duplicate account handling ঠিক রাখুন।
- `GET /`: Admin/Doctor; pagination ও search।
- `GET /search?q=`: name, patient ID, phone দিয়ে search। Regex ব্যবহার করলে user input escape করুন; search query length limit দিন।
- `GET /:id`: Admin/Doctor/নিজের profile দেখা Patient।
- `PUT /:id`: Admin/authorized Doctor/নিজের profile update করা Patient; Patient নিজের role, patient ID, account status বা privileged fields বদলাতে পারবেন না।
- `DELETE /:id`: Admin; medical history/audit তথ্য অক্ষুণ্ণ রাখার নীতি নির্ধারণ করুন।
- `GET /me/dashboard`: Patient-এর নিজস্ব upcoming appointments ও recent visits।

### Appointments — `appointment.routes.js`, `appointment.controller.js`

- `POST /`: Patient; authenticated user's patient profile থেকেই patient নির্ধারণ করুন—body-র patient ID বিশ্বাস করবেন না।
- `GET /`: Admin; filter ও pagination।
- `GET /my`: Patient-এর নিজস্ব history।
- `GET /doctor`: Doctor-এর নিজস্ব appointments।
- `GET /:id`: Admin, appointment-এ যুক্ত Doctor অথবা appointment-এর Patient; অন্য user-এর জন্য 404/403 policy ধারাবাহিক রাখুন।
- `PATCH /:id/status`: Admin অথবা appointment-সংশ্লিষ্ট Doctor; কেবল বৈধ transition অনুমোদন করুন।
- `PATCH /:id/cancel`: Admin অথবা সংশ্লিষ্ট Patient; কেবল অনুমোদিত status থেকে cancel করুন।
- Booking-এ active doctor, valid date, schedule, slot duration এবং ownership যাচাই করুন।
- Status transition table:
  - `pending -> confirmed | rejected | cancelled`
  - `confirmed -> completed | cancelled`
  - `rejected`, `completed`, `cancelled` terminal; Admin override দরকার হলে স্পষ্ট policy/test যোগ করুন।
- একই Doctor/date/slot-এ parallel booking test করুন; কেবল আগে query করে পরে create করলে race condition থাকে।

### Medical records — `record.routes.js`, `record.controller.js`

- `POST /`: Doctor; completed appointment এবং সংশ্লিষ্ট patient/doctor যাচাই।
- `GET /patient/:patientId`: Admin/সংশ্লিষ্ট Doctor/নিজের Patient।
- `GET /:id`: একই record-level authorization।
- `PUT /:id`: record তৈরি করা/সংশ্লিষ্ট authorized Doctor; appointment ownership যাচাই।
- `DELETE /:id`: Admin; medical audit policy অনুসরণ করুন।
- History `createdAt` descending ক্রমে দিন; response-এ প্রয়োজনীয় doctor display name populate করুন, internal sensitive fields নয়।

## 8. Frontend implementation guide

### Setup ও shared API

- `client/`-এ React + Vite app initialize করুন; `client/package.json`-এ scripts ও dependency রাখুন।
- `src/api/axios.js`: `VITE_API_URL` থেকে base URL নিন; request interceptor-এ token দিন; response error handling consistent করুন।
- Token storage নীতি সচেতনভাবে বাছুন; `localStorage` XSS ঝুঁকি রাখে। Security requirement অনুযায়ী HttpOnly cookie নিলে backend CORS/credentials/auth implementation-ও বদলাতে হবে। দুই পদ্ধতি মিশিয়ে ফেলবেন না।
- API calls component-এ ছড়িয়ে না দিয়ে ছোট feature API modules (যেমন `src/api/auth.js`, `appointments.js`) তৈরি করতে পারেন যখন একই endpoint বহু page থেকে ব্যবহৃত হবে।

### Authentication ও routing

- `AuthContext.jsx`: login, logout, current user, loading state এবং token/user persistence।
- `ProtectedRoute.jsx`: login check এবং role check; redirect-এর পরে role অনুযায়ী dashboard।
- `App.jsx`: public login/register এবং role-specific route tree; nested route-এর জন্য layout + Outlet।
- Refresh-এর পর auth state যাচাই করুন; stale token বা `/me` failure হলে login state পরিষ্কার করুন।
- `Register.jsx`-এ patient-only fields; client থেকে admin/doctor role পাঠাবেন না।

### Layouts, pages ও components

- Layout-এ role-specific navigation/sidebar ও nested page outlet রাখুন।
- `components/`-এ reusable `DataTable`, `SearchBar`, `Loader`, `ConfirmModal`, form field, `StatCard`, `DoctorCard`, `SlotPicker`, notification component রাখুন।
- Admin pages: dashboard, doctor/user/patient CRUD, all appointments filters, reports/export।
- Doctor pages: own dashboard, appointment status actions, patient search এবং medical record form।
- Patient pages: dashboard, doctor/date/slot selection, booking, appointment history/cancel, medical history/profile।
- `common/` pages: profile ও change password।
- প্রত্যেক async page-এ loading, empty, success, error state এবং form validation রাখুন।
- Responsive layout ও accessible labels/buttons নিশ্চিত করুন; error toast-এর পাশাপাশি field-level validation দেখান।
- Backend permission-কে UI-তে control hide করে প্রতিস্থাপন করবেন না; API-তে authorization অবশ্যই যাচাই করুন।

## 9. Development phases — এই ক্রমে implement করুন

### Phase 1 — Server foundation

1. Environment example, `.gitignore`, `config/db.js` যোগ করুন।
2. `server.js`-এ MongoDB connect সফল হওয়ার পর listen করুন।
3. CORS config, `/api/v1/health`, not-found এবং error handler যোগ করুন।
4. যাচাই: database configured থাকলে server ready; invalid DB config হলে startup failure; health route expected JSON দেয়।

### Phase 2 — User, patient ID ও authentication

1. `User`, `Patient`, `Counter` model।
2. Auth validation schema, auth middleware, auth controller/routes।
3. `seed.js`-এ environment-configured admin তৈরি/ensure করুন; hardcoded production password নয়।
4. যাচাই: patient register/login, duplicate email, wrong password, disabled account, expired/tampered token, patient ID uniqueness, role denial।

### Phase 3 — Doctor & patient management

1. Doctor/Patient model validation ও CRUD API।
2. Admin doctor create/update/status, patient search, pagination।
3. Record ownership/role authorization।
4. যাচাই: unauthorized role rejection, self-only profile access, escaped search input, invalid fields।

### Phase 4 — Appointment workflow

1. Schedule/slot generation এবং availability API।
2. Atomic double-booking protection, book/list/detail/cancel/status APIs।
3. State transition ও ownership checks।
4. যাচাই: overlap/invalid slot, concurrent booking, cancelled/rejected slot rebooking, unauthorized status change।

### Phase 5 — Medical records

1. Completed appointment-এ record create/edit/read।
2. Patient history, populated doctor details ও access control।
3. যাচাই: অন্য Patient-এর record access denied; unrelated Doctor access denied; incomplete appointment-এ record create rejected।

### Phase 6 — Dashboard & reports

1. Aggregation/count endpoints ও date filters।
2. CSV/PDF শুধু দরকার হলে dependency যোগ করে export করুন।
3. যাচাই: empty DB, date boundary, filters, format/content-type, large paginated report।

### Phase 7 — Frontend

1. Vite app, API client, AuthContext, login/register, protected routes।
2. Layout ও role dashboard।
3. Admin, Doctor, Patient pages-কে API-র সাথে এক feature করে connect করুন।
4. Loading/error/empty states, responsive styles ও form validation।
5. যাচাই: তিন role-এ navigation, refresh/login state, expired token, booking flow, access-denied state।

### Phase 8 — End-to-end hardening & deployment

1. API tests, UI/manual workflow tests, production build।
2. CORS, secret handling, index initialization, logs, backups ও deployment environment যাচাই।
3. Database migrations/index changes এবং seed behaviour deploy plan-এ লিখুন।

## 10. Test ও validation expectations

### Backend

- `server/package.json`-এ বাস্তব test runner যোগ করার পর `npm test` দিয়ে focused tests চালান; বর্তমান placeholder test script-কে test হিসেবে গণ্য করবেন না।
- Auth, authorization, patient ownership, validation, appointment state transitions ও slot concurrency-র জন্য API/unit tests লিখুন।
- MongoDB integration test-এ isolated test database ব্যবহার করুন; development/production database-এ destructive test চালাবেন না।
- অন্তত চালান: `node --check` সংশ্লিষ্ট JS file-এ, targeted tests, এবং শেষে `npm start`/health smoke test (available DB config সহ)।

### Frontend

- `npm run build`।
- Auth, role route, API loading/error, appointment booking ও medical history manual/UI tests।

### Done criteria

Feature “done” হবে কেবল যখন:

- API/UI requirement কার্যকর।
- Role এবং ownership checks backend-এ আছে।
- Success, invalid input, unauthorized, not found, conflict এবং server error behaviour পরীক্ষা করা হয়েছে।
- Existing behaviour অকারণে ভাঙেনি; documentation/config সরাসরি প্রয়োজন অনুযায়ী হালনাগাদ।
- Build/type/lint/test commands যেগুলো project-এ আছে সেগুলো pass করেছে; কোনো validation চালানো না গেলে কারণ উল্লেখ আছে।

## 11. Package ও command নীতি

- Backend package install/commands `server/` থেকে চালান; frontend package install/commands `client/` থেকে চালান।
- Backend-এ ইতিমধ্যে আছে: `express`, `mongoose`, `dotenv`, `cors`, `helmet`, `morgan`, `bcryptjs`, `jsonwebtoken`, `joi`।
- নতুন প্রয়োজন দেখা দিলে তবেই `express-rate-limit`, PDF/CSV, test runner বা UI packages যোগ করুন।
- `npm install` কেবল manifest পরিবর্তন বা dependency missing হলে চালান।
- বর্তমান server scripts: `npm run dev`, `npm start`; `dev` বর্তমানে Node watch mode ব্যবহার করে—`nodemon` আছে ধরে নেবেন না।

## 12. Security ও privacy guardrails

- Password bcrypt hash; JWT secret random, environment-only, expiry configured।
- Login endpoint rate-limit করুন এবং credential errors-এ user enumeration কমান।
- Joi দিয়ে request validate করুন; ObjectId, date, enum, pagination limits server-side যাচাই করুন।
- Patient medical data minimum necessary fields-এ সীমিত রাখুন; logs-এ password/token/medical details লিখবেন না।
- User-supplied regex escape করুন; Mongo query-তে request object সরাসরি spread করবেন না।
- CORS allowlist, secure headers, production error redaction ও HTTPS deployment।
- Role authorization + resource ownership প্রতিটি sensitive endpoint-এ।
- Medical history delete/modify করার আগে audit/retention policy বিবেচনা করুন।
- Seed credentials, `.env`, API tokens বা database URI source control-এ কখনো যোগ করবেন না।

## 13. Source specification

সম্পূর্ণ product requirements, data design এবং API details-এর জন্য `Hospital Management System (HMS).md` দেখুন। Specification-এর optional feature (password reset, PDF/CSV, charts) core authentication, CRUD ও appointment workflow-এর আগে implement করবেন না।
