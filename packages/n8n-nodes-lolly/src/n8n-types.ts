// SPDX-License-Identifier: MPL-2.0
/**
 * Structural TypeScript interfaces matching the n8n-workflow v1 node and credential API.
 * Kept dependency-free at runtime so the package compiles and executes in tests without
 * pulling the full n8n monorepo into the workspace.
 */

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;
export interface JsonObject {
  [key: string]: JsonValue | undefined;
}
export type JsonArray = JsonValue[];

export interface IDataObject {
  [key: string]: JsonValue | undefined;
}

export interface IBinaryData {
  data: string;
  mimeType: string;
  fileName?: string;
  fileExtension?: string;
  fileSize?: string;
  id?: string;
}

export type IBinaryKeyData = Record<string, IBinaryData>;

export interface INodeExecutionData {
  json: IDataObject;
  binary?: IBinaryKeyData;
  pairedItem?: { item: number } | Array<{ item: number }>;
}

export interface INodePropertyOptions {
  name: string;
  value: string | number | boolean;
  description?: string;
  action?: string;
}

export interface IDisplayOptions {
  show?: Record<string, Array<string | number | boolean>>;
  hide?: Record<string, Array<string | number | boolean>>;
}

export type NodePropertyTypes =
  | 'string'
  | 'number'
  | 'boolean'
  | 'options'
  | 'multiOptions'
  | 'json'
  | 'collection'
  | 'fixedCollection'
  | 'dateTime'
  | 'notice';

export interface INodeProperties {
  displayName: string;
  name: string;
  type: NodePropertyTypes;
  default: JsonValue;
  description?: string;
  placeholder?: string;
  required?: boolean;
  noDataExpression?: boolean;
  options?: INodePropertyOptions[] | INodeProperties[];
  displayOptions?: IDisplayOptions;
  typeOptions?: {
    password?: boolean;
    rows?: number;
    minValue?: number;
    maxValue?: number;
    multipleValues?: boolean;
  };
}

export interface INodeCredentialDescription {
  name: string;
  required?: boolean;
  displayOptions?: IDisplayOptions;
}

export interface IWebhookDescription {
  name: string;
  httpMethod: 'POST' | 'GET' | 'PUT' | 'DELETE' | 'HEAD';
  responseMode?: 'onReceived' | 'lastNode';
  path: string;
  isFullPath?: boolean;
}

export interface INodeTypeDescription {
  displayName: string;
  name: string;
  icon?: string;
  group: string[];
  version: number | number[];
  subtitle?: string;
  description: string;
  defaults: {
    name: string;
    color?: string;
  };
  inputs: string[];
  outputs: string[];
  credentials?: INodeCredentialDescription[];
  webhooks?: IWebhookDescription[];
  properties: INodeProperties[];
  usableAsTool?: boolean;
}

export interface IAuthenticateGeneric {
  type: 'generic';
  properties: {
    headers?: Record<string, string>;
    qs?: Record<string, string>;
  };
}

export interface ICredentialTestRequest {
  request: {
    baseURL?: string;
    url?: string;
    method?: 'GET' | 'POST' | 'HEAD';
    headers?: Record<string, string>;
    body?: IDataObject;
  };
}

export interface ICredentialType {
  name: string;
  displayName: string;
  documentationUrl?: string;
  properties: INodeProperties[];
  authenticate?: IAuthenticateGeneric;
  test?: ICredentialTestRequest;
}

export interface INodeHelpers {
  prepareBinaryData?: (
    binaryData: Buffer,
    filePath?: string,
    mimeType?: string,
  ) => Promise<IBinaryData>;
}

export interface IExecuteFunctions {
  getInputData(inputIndex?: number): INodeExecutionData[];
  getNodeParameter(parameterName: string, itemIndex: number, fallbackValue?: unknown): unknown;
  getCredentials(type: string, itemIndex?: number): Promise<IDataObject>;
  continueOnFail(): boolean;
  helpers?: INodeHelpers;
}

export interface IWebhookRequestObject {
  rawBody?: Buffer | Uint8Array | string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

export interface IWebhookResponseObject {
  statusCode?: number;
  status?: (code: number) => {
    json?: (payload: IDataObject) => void;
    send?: (body: string | IDataObject) => void;
    end?: (body?: string) => void;
  };
}

export interface IWebhookFunctions {
  getWebhookName(): string;
  getHeaderData(): Record<string, string | string[] | undefined>;
  getBodyData(): IDataObject;
  getRequestObject(): IWebhookRequestObject;
  getResponseObject(): IWebhookResponseObject;
  getNodeParameter(parameterName: string, fallbackValue?: unknown): unknown;
  getCredentials(type: string): Promise<IDataObject>;
  getWorkflowStaticData(type: 'node' | 'global'): IDataObject;
  helpers?: INodeHelpers;
}

export interface IWebhookResponseData {
  workflowData?: INodeExecutionData[][];
  webhookResponse?: JsonValue;
  noWebhookResponse?: boolean;
}

export interface INodeType {
  description: INodeTypeDescription;
  execute?(this: IExecuteFunctions): Promise<INodeExecutionData[][]>;
  webhook?(this: IWebhookFunctions): Promise<IWebhookResponseData>;
}
