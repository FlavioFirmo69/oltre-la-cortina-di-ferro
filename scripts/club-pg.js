import pg from 'pg';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
export const home=fileURLToPath(new URL('../../../work/club-auth/',import.meta.url));
export function credentials(){
  return {host:'127.0.0.1',port:55482,user:'scb_local',database:'postgres',
    password:readFileSync(join(home,'pg-password'),'utf8').trim(),connectionTimeoutMillis:4000};
}
export function localPool(){return new pg.Pool({...credentials(),max:5})}
