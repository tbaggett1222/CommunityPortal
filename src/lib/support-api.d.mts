export type Mode='standard'|'byok'|'platform';
export type Settings={mode:Mode;provider:string|null;model:string|null;monthlyBudgetCents:number};
export type Option={provider:string;model:string;billing:('byok'|'platform')[]};
export type Config={version:number;settings:Settings;options:Option[];maxMonthlyBudgetCents:number;generationEnabled:boolean};
export type Advisory={status:'ready_for_review'|'incomplete';advisoryOnly:true;findings:{topic:string;analysis:string;evidence:{quote:string;document:string;section:string;page:number}[]}[]};
export type Session={sessionId:string;tenantId:string;accessToken:string};
export type Api={
 dispose():void;
 getConfig():Promise<Config>;
 saveConfig(value:{settings:Settings;expectedVersion:number}):Promise<{version:number;settings:Settings}>;
 replaceCredential(value:{provider:string;apiKey:string}):Promise<{status:string}>;
 removeCredential(value:{provider:string}):Promise<{status:string}>;
 testConnection(value:{expectedVersion:number}):Promise<{status:string}>;
 run(value:{topic:string;approvedProvider:string;expectedVersion:number}):Promise<Advisory>;
};
export const SUPPORT_TOPICS:readonly (readonly [string,string])[];
export function createSupportApi(options:{apiOrigin:string;frontendOrigin:string;tenantId:string;sessionId:string;getSession:()=>Session|null|Promise<Session|null>;fetchImpl?:typeof fetch}):Api;
