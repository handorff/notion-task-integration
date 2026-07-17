export interface LogEvent {
  event: string;
  [key: string]: unknown;
}

export type LogWriter = (event: LogEvent) => void;

export const writeLog: LogWriter = (event) => {
  console.error(
    JSON.stringify({ timestamp: new Date().toISOString(), ...event }),
  );
};
