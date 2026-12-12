//the default configuration is a configuration that will *not* be used in production
//the sole purpose is to feature each and every relevant key and to provide a "ready-to-go" configuration
//so that a developer can run the application locally

module.exports = {

    //which port should the server bind to, chosing 8090 here because normally the
    port: 8090,

    //the ip that should be used
    listenip: "0.0.0.0",

    //configuration for the redis database
    //type indicates if fakeredis should be used (testing and devlopment)
    // or if a real redis db should be queried (production)
    database: {
        //type: 'mock' //mock - to use real redis comment this line and uncomment the next lines
        //for the mock type we're done configuring, however a real server needs some more love.
        //use this parameters, e.g. in your local setup or for production
        type: 'mock', //mock|real
        host: 'localhost',
        port: 6379,
        userName: '',
        password: ''
    },

    logging: {
        logLevel: 'info'
    },

    //how many items should be saved at max, keep in mind that this is +1 (starts with 0)
    maximumNumberOfHistoryItems: 1023,

    // how many visitors to a device last and history call do we store this is +1 (starts with 0)
    maximumNumberOfLocationVistors: 10,

    // if there's an unknown visitor (no deviceID given) do you want it still to be added to the visitor history?
    addEmptyVisitorDeviceIDtoVisitorHistory: false,

    // controls how visitor history entries are recorded: false = each device recorded once and updated on subsequent accesses, true = every access recorded as separate entry
    recordDetailedVisitorHistory: false,

    // enforce RequestMiataruDeviceKey validation for GetLocation read requests when the requesting device has a DeviceKey configured
    strictDeviceKeyCheck: true,

    // Block initial DeviceKey setup for shared web client IDs and the public demo device.
    deviceKeyEnrollmentBlockedIds: [
        'webclient',
        'WEBCLIENT',
        'BF0160F5-4138-402C-A5F0-DEB1AA1F4216'
    ],

    //namespacing for redis keys
    redisMiataruNamespace: "miad",

    //CORS configuration
    cors: {
        allowedOrigins: ["http://localhost:3000", "http://localhost:8080", "https://miataru.com"]
    },

    rateLimiting: {
        http: {
            enabled: true,
            maxConcurrentPerIp: 10,
            maxQueuePerIp: 50,
            queueTimeoutMs: 0,
            rejectionStatusCode: 429,
            rejectionMessage: 'Too Many Requests',
            timeoutMessage: 'Request timed out while waiting in rate limit queue'
        },
        redis: {
            enabled: true,
            maxConcurrent: 50,
            maxQueue: 100,
            queueTimeoutMs: 30000
        }
    },

    websocket: {
        maxMessageBytes: 16384,
        maxSubscriptionsPerSocket: 50,
        maxConnectionsPerIp: 20,
        heartbeatIntervalSeconds: 30,
        authTimeoutSeconds: 10,
        visitorRefreshIntervalSeconds: 60,
        maxBufferedBytes: 1048576,
        requireTlsInProduction: true
    }

};
