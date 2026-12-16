import * as Network from 'expo-network';

export async function isOnline(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();
    return Boolean(state.isConnected && state.isInternetReachable !== false);
  } catch {
    return false;
  }
}

export function subscribeToNetworkChanges(
  onStatusChange: (online: boolean) => void
): () => void {
  const subscription = Network.addNetworkStateListener((state) => {
    const online = Boolean(state.isConnected && state.isInternetReachable !== false);
    onStatusChange(online);
  });

  return () => {
    subscription.remove();
  };
}
