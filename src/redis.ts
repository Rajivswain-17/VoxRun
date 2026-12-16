// Node runs on the host. Docker publishes Redis on this local port.
export const redisConnection = {
  host: '127.0.0.1',
  port: Number(process.env.VOXRUN_REDIS_PORT ?? 6379),
};
