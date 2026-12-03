import { useSyncExternalStore } from 'react';
import { eggoraStore } from './eggoraStore';

let lastSignature = '';
let cachedSnapshot = {
  product: eggoraStore.getProduct(),
  deliveryConfig: eggoraStore.getDeliveryConfig(),
  adminSession: eggoraStore.getActiveAdminSession(),
  hasAdminAccount: eggoraStore.hasAdminAccount(),
  revision: '',
};

function getSnapshot() {
  const sig = eggoraStore.getStateSignature();
  if (sig !== lastSignature) {
    lastSignature = sig;
    cachedSnapshot = {
      product: eggoraStore.getProduct(),
      deliveryConfig: eggoraStore.getDeliveryConfig(),
      adminSession: eggoraStore.getActiveAdminSession(),
      hasAdminAccount: eggoraStore.hasAdminAccount(),
      revision: sig,
    };
  }
  return cachedSnapshot;
}

export function useEggoraPublicState() {
  return useSyncExternalStore(eggoraStore.subscribe, getSnapshot, getSnapshot);
}
