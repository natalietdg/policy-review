import { route } from '@forge/api';

// Can this person do `operation` ('read' or 'update') on the page? Asked with the given client, normally api.asApp(),
// because the callers run where no user is signed in (the scheduled publish, a Slack button) and then act as the app.
// Fails closed: any error or unexpected answer means no.
// https://developer.atlassian.com/cloud/confluence/rest/v1/api-group-content-permissions/
export async function userCan(client, pageId, accountId, operation) {
  if (!pageId || !accountId) return false;
  try {
    const res = await client.requestConfluence(route`/wiki/rest/api/content/${pageId}/permission/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ subject: { type: 'user', identifier: accountId }, operation }),
    });
    if (!res.ok) return false;
    const body = await res.json();
    return body?.hasPermission === true;
  } catch {
    return false;
  }
}
