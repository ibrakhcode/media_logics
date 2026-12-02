import { ros } from './client';

export const listHotspotUsers = () => ros('/ip/hotspot/user/print');
export const addHotspotUser = (params: Record<string, string>) => ros('/ip/hotspot/user/add', params);
export const setHotspotUser = (params: Record<string, string>) => ros('/ip/hotspot/user/set', params);
export const removeHotspotUser = (id: string) => ros('/ip/hotspot/user/remove', { '.id': id });
export const findHotspotUserByName = async (name: string) => {
  const users = await listHotspotUsers();
  return users.find((u: any) => String(u.name).toUpperCase() === name.toUpperCase());
};

export const listUserProfiles = () => ros('/ip/hotspot/user/profile/print');
export const addUserProfile = (params: Record<string, string>) => ros('/ip/hotspot/user/profile/add', params);
export const setUserProfile = (params: Record<string, string>) => ros('/ip/hotspot/user/profile/set', params);
export const removeUserProfile = (id: string) => ros('/ip/hotspot/user/profile/remove', { '.id': id });
