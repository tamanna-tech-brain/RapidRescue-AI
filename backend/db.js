const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/rapidrescue';
let isUsingMongoDB = false;

// Local JSON storage path
const LOCAL_DB_PATH = path.join(__dirname, 'local_db.json');

// Initial template for local JSON store
const initialData = {
  users: [],
  reports: [],
  audioReports: [],
  videoReports: [],
  imageReports: [],
  responderNetwork: [],
  notifications: [],
  logs: [],
  adminActions: []
};

// Check if local DB file exists, if not create it
if (!fs.existsSync(LOCAL_DB_PATH)) {
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(initialData, null, 2));
}

// Memory database fallback
const localDb = {
  read: () => {
    try {
      return JSON.parse(fs.readFileSync(LOCAL_DB_PATH, 'utf8'));
    } catch (e) {
      return initialData;
    }
  },
  write: (data) => {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2));
  }
};

// Mock Query interface mirroring basic Mongoose syntax
class MockQuery {
  constructor(data) {
    this.data = data;
  }
  sort(options) {
    if (typeof options === 'string') {
      const field = options.startsWith('-') ? options.substring(1) : options;
      const desc = options.startsWith('-');
      this.data.sort((a, b) => {
        if (a[field] < b[field]) return desc ? 1 : -1;
        if (a[field] > b[field]) return desc ? -1 : 1;
        return 0;
      });
    }
    return this;
  }
  limit(num) {
    this.data = this.data.slice(0, num);
    return this;
  }
  populate(field) {
    // Basic population simulation (e.g. populating reporter)
    const db = localDb.read();
    this.data = this.data.map(item => {
      if (item[field] && typeof item[field] === 'string') {
        const targetColl = field === 'reporter' ? 'users' : field;
        const matched = db[targetColl]?.find(x => x._id === item[field]);
        if (matched) {
          const result = { ...item };
          result[field] = matched;
          return result;
        }
      }
      return item;
    });
    return this;
  }
  then(resolve) {
    resolve(this.data);
  }
  catch(reject) {
    reject(new Error("Query failed"));
  }
}

// Generate mongoose-like model wrapper
const createMockModel = (collectionName) => {
  return {
    find: (filter = {}) => {
      const db = localDb.read();
      let list = db[collectionName] || [];
      
      // Filter matching logic
      list = list.filter(item => {
        for (let key in filter) {
          if (filter[key] && typeof filter[key] === 'object' && filter[key].$near) {
            // Near filter mock (always matches in mock)
            continue;
          }
          if (filter[key] !== undefined && item[key] !== filter[key]) {
            return false;
          }
        }
        return true;
      });
      
      return new MockQuery(list);
    },
    findOne: (filter = {}) => {
      const db = localDb.read();
      const list = db[collectionName] || [];
      const found = list.find(item => {
        for (let key in filter) {
          if (item[key] !== filter[key]) return false;
        }
        return true;
      });
      return found ? Promise.resolve(found) : Promise.resolve(null);
    },
    findById: (id) => {
      const db = localDb.read();
      const list = db[collectionName] || [];
      const found = list.find(item => item._id === id);
      return found ? Promise.resolve(found) : Promise.resolve(null);
    },
    create: (data) => {
      const db = localDb.read();
      const newRecord = {
        _id: uuidv4(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...data
      };
      if (!db[collectionName]) db[collectionName] = [];
      db[collectionName].push(newRecord);
      localDb.write(db);
      return Promise.resolve(newRecord);
    },
    findByIdAndUpdate: (id, updates, options = { new: true }) => {
      const db = localDb.read();
      const list = db[collectionName] || [];
      const index = list.findIndex(item => item._id === id);
      if (index === -1) return Promise.resolve(null);
      
      const updated = {
        ...list[index],
        ...updates,
        updatedAt: new Date().toISOString()
      };
      list[index] = updated;
      db[collectionName] = list;
      localDb.write(db);
      return Promise.resolve(updated);
    },
    deleteOne: (filter = {}) => {
      const db = localDb.read();
      const list = db[collectionName] || [];
      const index = list.findIndex(item => {
        for (let key in filter) {
          if (item[key] !== filter[key]) return false;
        }
        return true;
      });
      if (index !== -1) {
        list.splice(index, 1);
        db[collectionName] = list;
        localDb.write(db);
        return Promise.resolve({ deletedCount: 1 });
      }
      return Promise.resolve({ deletedCount: 0 });
    },
    countDocuments: (filter = {}) => {
      const db = localDb.read();
      let list = db[collectionName] || [];
      list = list.filter(item => {
        for (let key in filter) {
          if (item[key] !== filter[key]) return false;
        }
        return true;
      });
      return Promise.resolve(list.length);
    }
  };
};

// Database models dictionary
const models = {
  User: createMockModel('users'),
  EmergencyReport: createMockModel('reports'),
  AudioReport: createMockModel('audioReports'),
  VideoReport: createMockModel('videoReports'),
  ImageReport: createMockModel('imageReports'),
  ResponderNetwork: createMockModel('responderNetwork'),
  Notification: createMockModel('notifications'),
  EmergencyLog: createMockModel('logs'),
  AdminAction: createMockModel('adminActions')
};

// Seed default responders and admin if empty
const seedDefaultData = () => {
  const db = localDb.read();
  
  // Seed an admin if not exists
  if (db.users.length === 0) {
    const adminId = uuidv4();
    const citizenId = uuidv4();
    const responderId1 = uuidv4();
    const responderId2 = uuidv4();

    db.users.push(
      {
        _id: adminId,
        username: 'admin',
        email: 'admin@rapidrescue.ai',
        password: '$2a$10$7W/s1F36j.T8nO3i.6lQ0O.DpxaZtW/62e0p7.V19nQ1wD4k5wXjK', // hashed 'admin123'
        role: 'admin',
        createdAt: new Date().toISOString()
      },
      {
        _id: citizenId,
        username: 'John Doe',
        email: 'john@gmail.com',
        password: '$2a$10$7W/s1F36j.T8nO3i.6lQ0O.DpxaZtW/62e0p7.V19nQ1wD4k5wXjK', // hashed 'admin123'
        role: 'citizen',
        medicalInfo: { bloodType: 'O+', allergies: 'Penicillin', conditions: 'Asthma' },
        contacts: [{ name: 'Jane Doe', phone: '+15551234', relationship: 'Spouse' }],
        createdAt: new Date().toISOString()
      },
      {
        _id: responderId1,
        username: 'Dr. Sarah Smith',
        email: 'sarah@responder.ai',
        password: '$2a$10$7W/s1F36j.T8nO3i.6lQ0O.DpxaZtW/62e0p7.V19nQ1wD4k5wXjK',
        role: 'responder',
        createdAt: new Date().toISOString()
      },
      {
        _id: responderId2,
        username: 'Officer Mike Jones',
        email: 'mike@responder.ai',
        password: '$2a$10$7W/s1F36j.T8nO3i.6lQ0O.DpxaZtW/62e0p7.V19nQ1wD4k5wXjK',
        role: 'responder',
        createdAt: new Date().toISOString()
      }
    );

    db.responderNetwork.push(
      {
        _id: uuidv4(),
        user: responderId1,
        profession: 'Doctor',
        certificateUrl: 'cert_doc.pdf',
        isAvailable: true,
        rating: 4.9,
        liveLocation: { lat: 37.7749, lng: -122.4194 },
        status: 'Active',
        createdAt: new Date().toISOString()
      },
      {
        _id: uuidv4(),
        user: responderId2,
        profession: 'Security Guard',
        certificateUrl: 'cert_sec.pdf',
        isAvailable: true,
        rating: 4.7,
        liveLocation: { lat: 37.7849, lng: -122.4094 },
        status: 'Active',
        createdAt: new Date().toISOString()
      }
    );

    localDb.write(db);
    console.log('[LOCAL DB] Seeded initial admin and responders.');
  }
};

const connectDB = async () => {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 2000 // fail fast if mongo isn't active
    });
    isUsingMongoDB = true;
    console.log('MongoDB connected successfully.');
  } catch (err) {
    console.log('MongoDB connection failed. Switching to Local JSON Database Fallback.');
    isUsingMongoDB = false;
    seedDefaultData();
  }
};

const getModel = (modelName) => {
  if (isUsingMongoDB) {
    try {
      return mongoose.model(modelName);
    } catch (e) {
      // Model might not be compiled yet, compile dynamically
      const schemaName = modelName + 'Schema';
      // Fall back to local models or load from models folder
      return models[modelName];
    }
  }
  return models[modelName];
};

module.exports = {
  connectDB,
  getModel,
  isUsingMongoDB: () => isUsingMongoDB,
  localDb, // expose local raw db operations if needed
  models // mock models direct reference
};
