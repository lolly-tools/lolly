// SPDX-License-Identifier: MPL-2.0
/**
 * Lolly API credential definition for n8n workflows.
 * Covers Lolly MCP endpoints, Lolly Work durable APIs, and HMAC webhook secrets.
 */

import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from '../n8n-types.ts';

export class LollyApi implements ICredentialType {
  name = 'lollyApi';

  displayName = 'Lolly API';

  documentationUrl = 'https://lolly.tools/info/mcp.html';

  properties: INodeProperties[] = [
    {
      displayName: 'MCP Endpoint URL',
      name: 'mcpUrl',
      type: 'string',
      default: 'https://lolly.tools/api/mcp',
      placeholder: 'https://lolly.tools/api/mcp',
      description: 'HTTP JSON-RPC endpoint for Lolly MCP tools such as lolly_bom and lolly_check.',
    },
    {
      displayName: 'MCP Bearer Token',
      name: 'mcpToken',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      description: 'Optional bearer token for authenticated Lolly MCP instances.',
    },
    {
      displayName: 'Lolly Work Base URL',
      name: 'workBaseUrl',
      type: 'string',
      default: '',
      placeholder: 'https://work.example.com',
      description: 'Base origin of a Lolly Work server for campaigns, durable renders, batches, and deliveries.',
    },
    {
      displayName: 'Lolly Work API Token',
      name: 'workApiToken',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      description: 'Service or personal bearer token with render, campaign, or delivery scopes on Lolly Work.',
    },
    {
      displayName: 'Webhook Signing Secret',
      name: 'webhookSecret',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      description: 'Shared HMAC-SHA256 secret used to verify x-lolly-signature headers on incoming callbacks.',
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        Authorization:
          '={{$credentials.workApiToken ? "Bearer " + $credentials.workApiToken : ($credentials.mcpToken ? "Bearer " + $credentials.mcpToken : "")}}',
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: '={{$credentials.workBaseUrl || $credentials.mcpUrl}}',
      url: '={{$credentials.workBaseUrl ? "/api/v1/renders?limit=1" : ""}}',
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    },
  };
}
