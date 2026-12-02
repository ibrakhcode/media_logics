import { ros, withRouter } from './client';

export async function getRouterInfo() {
  return withRouter(async (conn) => {
    const safe = async (cmd: string) => { try { const r = await conn.write(cmd); return Array.isArray(r)?r:r?[r]:[]; } catch { return []; } };
    const [resource, board, identity] = await Promise.all([
      safe('/system/resource/print'), safe('/system/routerboard/print'), safe('/system/identity/print')
    ]);
    const profiles = await safe('/ip/hotspot/user/profile/print');
    return {
      identity: identity[0] || null,
      resource: resource[0] || null,
      routerboard: board[0] || null,
      hotspotProfileCount: profiles.length,
      apiPort: process.env.MIKROTIK_PORT || '8728',
    };
  });
}

export async function getInterfaces() { return ros('/interface/print'); }
export async function getIpAddresses() { return ros('/ip/address/print'); }
export async function getDhcpClient() { return ros('/ip/dhcp-client/print'); }
export async function getDhcpServer() { return ros('/ip/dhcp-server/print'); }
export async function getBridges() { return ros('/interface/bridge/print'); }
export async function getHotspots() { return ros('/ip/hotspot/print'); }
export async function getHotspotProfiles() { return ros('/ip/hotspot/profile/print'); }
export async function getHotspotUserProfiles() { return ros('/ip/hotspot/user/profile/print'); }
export async function getFirewallFilter() { return ros('/ip/firewall/filter/print'); }
export async function getDns() { return ros('/ip/dns/print'); }
export async function getLogs() { try { return await ros('/log/print'); } catch { return []; } }

export async function getConfigurationSnapshot() {
  const [resource, routerboard, identity, interfaces, addresses, dhcpClient, dhcpServer, bridges, hotspots, hotspotProfiles, userProfiles, firewall, dns] = await Promise.all([
    ros('/system/resource/print').catch(()=>[]),
    ros('/system/routerboard/print').catch(()=>[]),
    ros('/system/identity/print').catch(()=>[]),
    getInterfaces().catch(()=>[]),
    getIpAddresses().catch(()=>[]),
    getDhcpClient().catch(()=>[]),
    getDhcpServer().catch(()=>[]),
    getBridges().catch(()=>[]),
    getHotspots().catch(()=>[]),
    getHotspotProfiles().catch(()=>[]),
    getHotspotUserProfiles().catch(()=>[]),
    getFirewallFilter().catch(()=>[]),
    getDns().catch(()=>[]),
  ]);
  return { resource: resource[0]||null, routerboard: routerboard[0]||null, identity: identity[0]||null, interfaces, addresses, dhcpClient, dhcpServer, bridges, hotspots, hotspotProfiles, userProfiles, firewall, dns };
}
