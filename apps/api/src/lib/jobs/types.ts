export interface JobPayloadMap {
  'test.echo': {
    message: string;
  };
}

export type JobName = keyof JobPayloadMap;

export type JobHandler<K extends JobName> = (payload: JobPayloadMap[K]) => Promise<void> | void;
