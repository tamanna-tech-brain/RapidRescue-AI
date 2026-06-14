# RapidRescue AI - API Documentation

The backend server is designed to run on `http://localhost:5000` by default. It provides a RESTful JSON interface.

## 1. Authentication Endpoints

### Register User
* **Endpoint**: `POST /api/auth/signup`
* **Payload**:
  ```json
  {
    "username": "John Doe",
    "email": "john@gmail.com",
    "password": "securepassword123",
    "role": "citizen"
  }
  ```
* **Response (201 Created)**:
  ```json
  {
    "token": "JWT_BEARER_TOKEN_HERE",
    "user": {
      "id": "user-uuid",
      "username": "John Doe",
      "email": "john@gmail.com",
      "role": "citizen",
      "medicalInfo": { "bloodType": "", "allergies": "", "conditions": "" },
      "contacts": []
    }
  }
  ```

### Login User
* **Endpoint**: `POST /api/auth/login`
* **Payload**:
  ```json
  {
    "email": "john@gmail.com",
    "password": "securepassword123"
  }
  ```
* **Response (200 OK)**: Contains authorization token and user profile objects.

### Google OAuth Simulator
* **Endpoint**: `POST /api/auth/google-login`
* **Payload**:
  ```json
  {
    "email": "john@gmail.com",
    "name": "John Doe",
    "googleId": "google-oauth-id-1234"
  }
  ```

### Get Profile Details
* **Endpoint**: `GET /api/auth/me`
* **Headers**: `Authorization: Bearer <token>`

### Update Profile & Preferences
* **Endpoint**: `PUT /api/auth/profile`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**: Includes variables to edit (e.g. `medicalInfo`, `contacts`, `language`, `theme`).

---

## 2. Emergency Reports & Dispatching

### File SOS Incident
* **Endpoint**: `POST /api/reports/create`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**:
  ```json
  {
    "type": "Fire Emergency",
    "severity": 9,
    "location": { "lat": 37.7749, "lng": -122.4194 },
    "evidenceUrl": "",
    "evidenceType": "none",
    "aiSummary": "Double story residential fire.",
    "priority": "HIGH"
  }
  ```

### Get Operational Log Table
* **Endpoint**: `GET /api/reports/all`
* **Headers**: `Authorization: Bearer <token>`

### Get Self Reports
* **Endpoint**: `GET /api/reports/my`
* **Headers**: `Authorization: Bearer <token>`

### Verify Incident (Admin Audit)
* **Endpoint**: `PUT /api/reports/:id/verify`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**:
  ```json
  {
    "status": "Verifying", 
    "remarks": "Visual smoke column confirmed by highway cameras.",
    "isFalseAlarm": false
  }
  ```

### Dispatch Force (Agency Assignment)
* **Endpoint**: `PUT /api/reports/:id/assign`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**:
  ```json
  {
    "agency": "Municipal Fire & Rescue Force",
    "responderIds": ["responder-user-id-1", "responder-user-id-2"]
  }
  ```

---

## 3. Responder Network

### Query Nearby Responders (GPS Radius Filter)
* **Endpoint**: `GET /api/responders/nearby`
* **Headers**: `Authorization: Bearer <token>`
* **Query Params**: `lat`, `lng`, `radius` (in meters: e.g. 100, 500, 1000, 5000)

### Toggle Roster Status
* **Endpoint**: `PUT /api/responders/toggle-status`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**: Updates coordinates (`liveLocation`), availability checkbox (`isAvailable`), or activity state (`status`).

---

## 4. AI Analyzer Engine

### Analyze Scanning Capture
* **Endpoint**: `POST /api/ai/analyze-image`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**:
  ```json
  {
    "imageBase64": "DATA_URI_STRING...",
    "sampleType": "fire" 
  }
  ```
* **Response (200 OK)**: Returns bounding boxes (`box`), confidence percentages, and AI hazard reports.

### Analyze Temporal Video Timeline
* **Endpoint**: `POST /api/ai/analyze-video`
* **Payload**: `sampleType` ('fire' or 'accident')
* **Response**: Returns chronological key-frames log.

### Analyze Acoustic Microphones
* **Endpoint**: `POST /api/ai/analyze-audio`
* **Payload**: `sampleType` ('screams', 'explosion', 'crash')
* **Response**: Decibel analytics and confidence ranges.

---

## 5. Operations Analytics

### Admin Summary Statistics
* **Endpoint**: `GET /api/analytics/summary`
* **Headers**: `Authorization: Bearer <token>` (Admin Only)
* **Response**: Incident category frequency logs, average dispatch speeds, and false alarm rate timeline coordinates.
