import {
  initializeApp,
  type FirebaseApp,
  type FirebaseOptions,
} from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  type Auth,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, type Functions } from "firebase/functions";
import { connectStorageEmulator, getStorage, type FirebaseStorage } from "firebase/storage";

import { initializeWebAppCheck } from "./appCheck";
import {
  createFirebaseRuntimeIdentity,
  getFirebaseClientState,
  type FirebaseRuntime,
} from "./clientState";
import {
  FirebaseClientError,
  readFirebaseConfig,
  toFirebaseClientError,
  type FirebasePublicConfig,
} from "./config";

function toFirebaseOptions(config: FirebasePublicConfig): FirebaseOptions {
  return {
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    projectId: config.projectId,
    storageBucket: config.storageBucket,
    messagingSenderId: config.messagingSenderId,
    appId: config.appId,
  };
}

function getFirebaseRuntime(): FirebaseRuntime | null {
  // cache를 확인하기 전에 현재 bundle의 환경 정책을 항상 검증한다.
  const configState = readFirebaseConfig(import.meta.env, import.meta.env.MODE);
  if (!configState.enabled) {
    return null;
  }

  const state = getFirebaseClientState();
  const currentIdentity = createFirebaseRuntimeIdentity(
    configState.value,
    import.meta.env.MODE,
  );

  if (
    state.runtimeIdentity !== undefined &&
    state.runtimeIdentity !== currentIdentity
  ) {
    throw new FirebaseClientError("FIREBASE_CONFIG_MISMATCH");
  }
  state.runtimeIdentity = currentIdentity;

  if (state.runtime !== undefined) {
    return state.runtime;
  }
  if (state.runtimeError) {
    throw state.runtimeError;
  }

  try {
    // Firebase SDK 호출은 첫 getter 호출 전에는 실행하지 않는다.
    const app = initializeApp(toFirebaseOptions(configState.value));
    state.runtime = { app, config: configState.value };
    return state.runtime;
  } catch (error) {
    state.runtimeError = toFirebaseClientError(
      error,
      "FIREBASE_INITIALIZATION_FAILED",
    );
    throw state.runtimeError;
  }
}

export function getFirebaseApp(): FirebaseApp | null {
  return getFirebaseRuntime()?.app ?? null;
}

export function getFirebaseAuth(): Auth | null {
  const currentRuntime = getFirebaseRuntime();
  if (!currentRuntime) {
    return null;
  }

  const state = getFirebaseClientState();
  if (state.auth) {
    return state.auth;
  }
  if (state.authError) {
    throw state.authError;
  }

  try {
    const nextAuth = getAuth(currentRuntime.app);
    if (currentRuntime.config.useEmulators) {
      connectAuthEmulator(nextAuth, "http://127.0.0.1:9099", {
        disableWarnings: true,
      });
    }
    state.auth = nextAuth;
    return state.auth;
  } catch (error) {
    state.authError = toFirebaseClientError(
      error,
      "FIREBASE_SERVICE_INITIALIZATION_FAILED",
    );
    throw state.authError;
  }
}

export function getFirestoreDb(): Firestore | null {
  const currentRuntime = getFirebaseRuntime();
  if (!currentRuntime) {
    return null;
  }

  const state = getFirebaseClientState();
  if (state.firestore) {
    return state.firestore;
  }
  if (state.firestoreError) {
    throw state.firestoreError;
  }

  try {
    if (!currentRuntime.config.useEmulators) {
      initializeWebAppCheck(currentRuntime.app, currentRuntime.config);
    }

    const nextFirestore = getFirestore(currentRuntime.app);
    if (currentRuntime.config.useEmulators) {
      connectFirestoreEmulator(nextFirestore, "127.0.0.1", 8080);
    }
    state.firestore = nextFirestore;
    return state.firestore;
  } catch (error) {
    state.firestoreError = toFirebaseClientError(
      error,
      "FIREBASE_SERVICE_INITIALIZATION_FAILED",
    );
    throw state.firestoreError;
  }
}

export function getFirebaseStorage(): FirebaseStorage | null {
  const currentRuntime = getFirebaseRuntime();
  if (!currentRuntime) return null;
  const state = getFirebaseClientState();
  if (state.storage) return state.storage;
  if (state.storageError) throw state.storageError;
  try {
    const nextStorage = getStorage(currentRuntime.app);
    if (currentRuntime.config.useEmulators) connectStorageEmulator(nextStorage, "127.0.0.1", 9199);
    state.storage = nextStorage;
    return nextStorage;
  } catch (error) {
    state.storageError = toFirebaseClientError(error, "FIREBASE_SERVICE_INITIALIZATION_FAILED");
    throw state.storageError;
  }
}

export function getFirebaseFunctions(): Functions | null {
  const currentRuntime = getFirebaseRuntime();
  if (!currentRuntime) return null;
  const state = getFirebaseClientState();
  if (state.functions) return state.functions;
  if (state.functionsError) throw state.functionsError;
  try {
    const nextFunctions = getFunctions(currentRuntime.app, "asia-northeast3");
    if (currentRuntime.config.useEmulators) connectFunctionsEmulator(nextFunctions, "127.0.0.1", 5001);
    state.functions = nextFunctions;
    return nextFunctions;
  } catch (error) {
    state.functionsError = toFirebaseClientError(error, "FIREBASE_SERVICE_INITIALIZATION_FAILED");
    throw state.functionsError;
  }
}
