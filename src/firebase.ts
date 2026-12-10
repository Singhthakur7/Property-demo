import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getDatabase, Database } from 'firebase/database';
import { appConfig } from './config/appConfig';

const firebaseConfig = {
  apiKey: appConfig.firebaseChat.apiKey,
  authDomain: appConfig.firebaseChat.authDomain,
  databaseURL: appConfig.firebaseChat.databaseURL,
  projectId: appConfig.firebaseChat.projectId,
  storageBucket: appConfig.firebaseChat.storageBucket,
  messagingSenderId: appConfig.firebaseChat.messagingSenderId,
  appId: appConfig.firebaseChat.appId,
};

export const isFirebaseConfigured = appConfig.firebaseChat.isConfigured;

let appInstance: FirebaseApp | null = null;
let databaseInstance: Database | null = null;

if (isFirebaseConfigured) {
  try {
    appInstance =
      getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    databaseInstance = getDatabase(appInstance);
  } catch {
    appInstance = null;
    databaseInstance = null;
  }
}

export const firebaseApp = appInstance;
export const rtdb = databaseInstance;
export { firebaseConfig };
