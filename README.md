# miataru-server

**Version 3.1.0** updates security-sensitive dependencies in the server, Statistics UI, and WebSocket-to-MQTT bridge.

This is the source code of a Miataru server side implementation. You can get more information [here](http://www.miataru.com).

## What's New in Version 3.0

Version 3.0 updates the runtime and dependencies while retaining miataru API 1.1 and the existing `/v1/` and legacy endpoints.

- **Node.js 26 or newer** is required for the server and both Node.js tools under `dev/`; Docker and CI use Node.js 26.
- **Express 5 and Redis client 6** replace the previous major versions. Route patterns, empty-body validation, callback commands, and Redis transactions have been adapted.
- **Redis authentication** now uses `database.userName` and `database.password`. Existing populated fields that were previously ignored now affect connections.
- **Statistics UI** bundles Redis 8.10.1, requires `STATS_REDIS_PASSWORD` in Compose, and binds the cache port to loopback only.
- **Reproducible installs** use the committed lockfiles and `npm ci`. Development dependencies include Mocha 12 and Chai 6.

The server release number is separate from the protocol version: clients continue to use API 1.1. Existing `RequestMiataruDeviceID`, DeviceKey, and allowed-device requirements still apply.

Read the [3.0 release notes](docs/RELEASE_NOTES_V3.md) and [upgrade guide](docs/MIGRATION_V3.md) before updating a deployment with existing Redis data. See [API 1.1 Security Documentation](docs/API_1.1_SECURITY.md) for protocol authentication.

## What is Miataru?

If you want to track where you have been and allow your own services and toolchain to access your location data you have a lot of options.

With most of the services that allow you to track your location over time you give away control over that very important piece of information. You simply don't know what all those service providers do with your data.

That's why Miataru was created. Miataru or 見当たる is Japanese and means "be found" or "to come across" and it's a set of client and server application that allow you to track your location and retain full control over your location data.

Since the server application and protocol will be fully opened and can be downloaded and hosted on your own servers this means you can be in full control every second of using Miataru.

If you do not have the option of hosting the Miataru server yourself we're offering a free service that allows you to connect the Miataru client applications with your own services.

By default Miataru does only store the last known location. And it only does that for a pre-defined amount of time. Nothing is written to any disk, everything is in-memory only and only available for a pre-defined time-window.

With it's simple API it allows you to use Miataru to your own needs and practices.

## API Endpoints

The Miataru server provides both versioned (v1) and legacy API endpoints for maximum compatibility:

### Version 1 API (Recommended)
- **POST** `/v1/UpdateLocation` - Store location data
- **POST** `/v1/GetLocation` - Retrieve current location
- **POST** `/v1/GetLocationGeoJSON` - Get location in GeoJSON format
- **GET** `/v1/GetLocationGeoJSON/:id` - Get location in GeoJSON format via GET
- **POST** `/v1/GetLocationHistory` - Retrieve location history
- **POST** `/v1/GetVisitorHistory` - Retrieve visitor history
- **POST** `/v1/DeleteLocation` - Delete all location data for a device
- **POST** `/v1/setDeviceKey` - Set or change device key (API 1.1)
- **POST** `/v1/setAllowedDeviceList` - Manage allowed devices list (API 1.1)
- **POST** `/v1/getAllowedDeviceList` - Read allowed devices list (API 1.1)
- **POST** `/v1/setDeviceSlogan` - Set optional device slogan (API 1.1, max 40 chars)
- **POST** `/v1/getDeviceSlogan` - Get optional device slogan (API 1.1)
- **POST** `/v1/getDeviceSecurityStatus` - Get DeviceKey/ACL status for a target device (API 1.1)
- **WS/WSS** `/v1/ws/location` - Subscribe to current-location updates for one or more devices

### Legacy API (Backward Compatibility)
- **POST** `/UpdateLocation` - Store location data
- **POST** `/GetLocation` - Retrieve current location
- **POST** `/GetLocationGeoJSON` - Get location in GeoJSON format
- **GET** `/GetLocationGeoJSON/:id` - Get location in GeoJSON format via GET
- **POST** `/GetLocationHistory` - Retrieve location history
- **POST** `/GetVisitorHistory` - Retrieve visitor history
- **POST** `/DeleteLocation` - Delete all location data for a device
- **POST** `/setDeviceKey` - Set or change device key (API 1.1)
- **POST** `/setAllowedDeviceList` - Manage allowed devices list (API 1.1)
- **POST** `/getAllowedDeviceList` - Read allowed devices list (API 1.1)
- **POST** `/setDeviceSlogan` - Set optional device slogan (API 1.1, max 40 chars)
- **POST** `/getDeviceSlogan` - Get optional device slogan (API 1.1)
- **POST** `/getDeviceSecurityStatus` - Get DeviceKey/ACL status for a target device (API 1.1)

## Security Features (API 1.1)

### DeviceKey Authentication

DeviceKey provides authentication for write operations and visitor history access. With `strictDeviceKeyCheck: true` (default), it also protects GetLocation read requests by validating the requesting device identity when that requesting device has a DeviceKey configured. Once set, devices must provide the correct DeviceKey to:
- Update location data
- Delete location data
- Access visitor history
- Set device slogan
- Access GetLocation as a requesting device (via `MiataruConfig.RequestMiataruDeviceKey` when strict checks are enabled)

`getDeviceSlogan` additionally requires a valid authenticated requesting device pair (`RequestDeviceID` + `RequestDeviceKey`). Allowed-devices restrictions are intentionally not applied to slogan reads. Successful reads are recorded in visitor history of the target device (analogous to `GetLocation`).
`getDeviceSecurityStatus` uses the same requester authentication pair and returns `HasDeviceKey` plus `IsAllowedDeviceListEnabled` for the target device.
`getAllowedDeviceList` uses the target device owner pair (`DeviceID` + `DeviceKey`) and returns the current ACL contents plus `IsAllowedDeviceListEnabled`.

See [API 1.1 Security Documentation](docs/API_1.1_SECURITY.md) for details.

### Allowed Devices List

The allowed devices list provides granular access control, allowing you to specify which devices can access:
- Current location (via GetLocation)
- Location history (via GetLocationHistory)

Devices without permission receive no location data (null or empty). Visitor history still records every device that requests a location (including those without access), so the device owner can see who tried to access their data in GetVisitorHistory.
The owner can read the stored ACL via `/v1/getAllowedDeviceList`.

See [API 1.1 Security Documentation](docs/API_1.1_SECURITY.md) for details.

## Migration from API 1.0

**IMPORTANT:** All clients must update their `GetLocation` and `GetLocationHistory` requests to include `RequestMiataruDeviceID` in the `MiataruConfig` object. Requests without this field will return 400 Bad Request. Other security features remain opt-in:

### Required Update: RequestMiataruDeviceID

Add `MiataruConfig` with `RequestMiataruDeviceID` to all GetLocation and GetLocationHistory requests:

```json
{
  "MiataruConfig": {
    "RequestMiataruDeviceID": "your-client-identifier",
    "RequestMiataruDeviceKey": "optional-requester-device-key"
  },
  "MiataruGetLocation": [...]
}
```

The identifier can be:
- A unique device ID
- An application identifier
- Any opaque client identifier that does not contain `:`

All incoming DeviceID-style fields (`Device`, `DeviceID`, `RequestDeviceID`, `RequestMiataruDeviceID`, allowlist `DeviceID`) must not contain `:`. Requests with `:` in those identifiers return `400 Bad Request`.

`RequestMiataruDeviceKey` is optional in request payloads. For `GetLocation`, the server validates it only when:
- `strictDeviceKeyCheck` is enabled (`true` by default), and
- the requesting device (`RequestMiataruDeviceID`) has a DeviceKey configured.

DeviceKey validation is consistent across API 1.1 endpoints:
- required DeviceKey fields must be strings, non-empty, and at most 256 characters
- optional DeviceKey fields may be omitted, sent as `null`, or sent as `""`

For compatibility, the server also accepts the alias `requestingDeviceKey`.

### Other Changes

Security features are opt-in:
- Devices without DeviceKey set work exactly as before
- Devices without allowed devices list work exactly as before
- Response formats are largely unchanged; `GetLocation` responses now include optional `Slogan` per location entry
- `GetLocationHistory` continues to support JSON payloads and also accepts the legacy `Device=<id>&Amount=<n>` string form

Input validation is stricter for malformed requests:
- DeviceIDs containing `:` are rejected with `400 Bad Request`
- invalid DeviceKey types/oversized values are rejected with `400 Bad Request`
- `UpdateLocation` rejects invalid numeric values outside supported bounds
- `GetLocationHistory` rejects ambiguous legacy string separators such as `;`, `,`, or `:`

**Breaking Changes:** 
- **RequestMiataruDeviceID is mandatory** for GetLocation and GetLocationHistory - See [Migration Guide](docs/MIGRATION_REQUESTMIATARUDEVICEID.md)
- **GetLocationGeoJSON returns 401 Unauthorized when DeviceKey is set**. See [Compatibility Assessment](docs/COMPATIBILITY_ASSESSMENT.md) for details.

For client migration guidance:
- **Quick Migration**: [RequestMiataruDeviceID Migration Guide](docs/MIGRATION_REQUESTMIATARUDEVICEID.md)
- **Full Guide**: [iOS Client Adoption Guide](docs/CLIENT_ADOPTION_API_1.1.md)
- **Practical End-to-End Examples**: [API 1.1 Practical Examples](docs/PRACTICAL_API_1.1_EXAMPLES.md)

## Run the Server

Check out the repo:  
`git clone git@github.com:miataru/miataru-server.git`

Install dependencies:  
`npm ci`

Run the tests:  
`npm run test:all` (or `make run-all-tests`)

Local runtime note:
- `package.json` requires **Node.js >= 26.0.0**
- Recommended Node.js version for local development/tests: **26.x**
- Docker default runtime in this repository: **node:26-alpine**
- Select Node.js 26 with `nvm use` if you use nvm; `.nvmrc` is included.
- Start the server with `npm start`; the default configuration uses in-memory FakeRedis. Use `database.type: 'real'` for persistent deployments.
- The integration test `recordDetailedVisitorHistory.tests.js` case `should respect maximumNumberOfLocationVistors limit as unique device limit` explicitly uses a 5000ms timeout because it performs multiple sequential HTTP requests plus async Redis writes and can exceed Mocha's default 2000ms in CI.

## Configuration

Configuration files live in `./config/` and are merged in this order:

1. `config/default.js`
2. `config/{NODE_ENV}.js` if `NODE_ENV` is set and the file exists
3. `config/user.{USER}.js` only when `NODE_ENV=development`
4. `--externalconfig=/absolute/path/to/config.js`
5. Additional CLI flags such as `--port=9000`

Example:

```bash
NODE_ENV=development node server.js --externalconfig=/etc/miataru/config.js --port=9000
```

Minimal custom config:

```javascript
module.exports = {
    port: 8090,
    listenip: '0.0.0.0',
    database: {
        type: 'real',
        host: '127.0.0.1',
        port: 6379
    }
};
```

Start Server:
`node server.js`

The server will, in the default configuration, listen on localhost port 8090. To do some test requests on the commandline, do this:

### Configuration Reference

| Key | Default | Description |
| --- | --- | --- |
| `port` | `8090` | TCP port used by the HTTP server. |
| `listenip` | `0.0.0.0` | Bind address for the HTTP server. |
| `database.type` | `'mock'` | `'mock'` uses in-memory `fakeredis`, `'real'` uses a Redis server. |
| `database.host` | `'localhost'` | Redis host used when `database.type` is `'real'`. |
| `database.port` | `6379` | Redis port used when `database.type` is `'real'`. |
| `database.userName` | `''` | Redis ACL username; leave empty to use the default user. |
| `database.password` | `''` | Redis password for ACL or requirepass authentication; leave empty only for servers without authentication. |
| `logging.logLevel` | `'info'` | Logger threshold. Accepts strings such as `info`, `warn`, `error` or numeric levels. |
| `maximumNumberOfHistoryItems` | `1023` | Maximum number of stored location-history entries per device. |
| `maximumNumberOfLocationVistors` | `10` | Maximum stored visitor-history entries or unique visitors, depending on `recordDetailedVisitorHistory`. |
| `addEmptyVisitorDeviceIDtoVisitorHistory` | `false` | Controls whether empty requester IDs are still written to visitor history. |
| `recordDetailedVisitorHistory` | `false` | `false` keeps only the newest entry per requester; `true` stores every access as a separate event. |
| `strictDeviceKeyCheck` | `true` | Validates `MiataruConfig.RequestMiataruDeviceKey` for `GetLocation` and `GetLocationHistory` when the requesting device has a configured DeviceKey. |
| `redisMiataruNamespace` | `'miad'` | Prefix for all Redis keys created by the server. |
| `cors.allowedOrigins` | `["http://localhost:3000", "http://localhost:8080", "https://miataru.com"]` | Allowed browser origins. Requests without an `Origin` header, such as `curl` or native apps, are still accepted. |
| `rateLimiting.http.enabled` | `true` | Enables the per-IP HTTP concurrency limiter middleware. |
| `rateLimiting.http.maxConcurrentPerIp` | `10` | Maximum in-flight HTTP requests per client IP. |
| `rateLimiting.http.maxQueuePerIp` | `50` | Maximum queued HTTP requests per client IP. |
| `rateLimiting.http.queueTimeoutMs` | `0` | Queue timeout for waiting HTTP requests. `0` means no timeout. |
| `rateLimiting.http.rejectionStatusCode` | `429` | HTTP status returned when the HTTP limiter rejects a request. |
| `rateLimiting.http.rejectionMessage` | `'Too Many Requests'` | Error body used when the HTTP limiter queue is full. |
| `rateLimiting.http.timeoutMessage` | `'Request timed out while waiting in rate limit queue'` | Error body used when an enqueued request times out. |
| `rateLimiting.redis.enabled` | `true` | Enables the global Redis concurrency limiter. |
| `rateLimiting.redis.maxConcurrent` | `50` | Maximum simultaneous Redis commands. |
| `rateLimiting.redis.maxQueue` | `100` | Maximum queued Redis commands. |
| `rateLimiting.redis.queueTimeoutMs` | `30000` | Timeout for queued Redis commands in milliseconds. |
| `websocket.maxMessageBytes` | `16384` | Maximum inbound WebSocket message size in bytes. |
| `websocket.maxSubscriptionsPerSocket` | `50` | Maximum target devices in one WebSocket subscription message. |
| `websocket.maxConnectionsPerIp` | `20` | Maximum concurrent WebSocket connections per client IP. |
| `websocket.heartbeatIntervalSeconds` | `30` | WebSocket ping interval; connections missing a pong are terminated. |
| `websocket.authTimeoutSeconds` | `10` | Time allowed for the first valid subscription message after connect. |
| `websocket.visitorRefreshIntervalSeconds` | `60` | How often active WebSocket subscriptions refresh visitor-history presence. |
| `websocket.maxBufferedBytes` | `1048576` | Maximum queued outbound data before a slow WebSocket client is closed. |
| `websocket.requireTlsInProduction` | `true` | Requires TLS or `X-Forwarded-Proto: https` for WebSocket upgrades in production. |

### Request-Level Config (`MiataruConfig`)

The runtime configuration above controls the server itself. Some API behavior is additionally controlled per request through `MiataruConfig`:

| Field | Used by | Description |
| --- | --- | --- |
| `EnableLocationHistory` | `UpdateLocation` | String flag. `"true"` stores the new point in history and also updates the last-known location. Any other value disables history for that request. |
| `LocationDataRetentionTime` | `UpdateLocation` | Retention in minutes for the last-known location when history is disabled. |
| `RequestMiataruDeviceID` | `GetLocation`, `GetLocationHistory`, WebSocket subscriptions | Mandatory requester identifier in API 1.1. Also used for visitor history and allowed-device checks. |
| `RequestMiataruDeviceKey` | `GetLocation`, `GetLocationHistory`, WebSocket subscriptions | Optional requester key. Enforced when `strictDeviceKeyCheck` is enabled and the requesting device has a stored DeviceKey. |

All DeviceID-like values must not contain `:`. DeviceKey values must be strings up to 256 characters. The server also accepts `requestingDeviceID` / `requestingDeviceKey` as compatibility aliases on read requests.

### Basic Examples

**Set a location:**
```bash
curl -H 'Content-Type: application/json' -X POST 'http://localhost:8090/v1/UpdateLocation' \
  -d '{"MiataruConfig":{"EnableLocationHistory":"True","LocationDataRetentionTime":"15"},"MiataruLocation":[{"Device":"7b8e6e0ee5296db345162dc2ef652c1350761823","Timestamp":"1376735651302","Longitude":"10.837502","Latitude":"49.828925","HorizontalAccuracy":"50.00"}]}'
```

**Retrieve a location:**
```bash
curl -H 'Content-Type: application/json' -X POST 'http://localhost:8090/v1/GetLocation' \
  -d '{"MiataruGetLocation":[{"Device":"7b8e6e0ee5296db345162dc2ef652c1350761823"}],"MiataruConfig":{"RequestMiataruDeviceID":"requesting-device-id","RequestMiataruDeviceKey":"optional-requester-key"}}'
```

**Typical `GetLocation` response (with optional `Slogan`):**
```json
{
  "MiataruLocation": [
    {
      "Device": "7b8e6e0ee5296db345162dc2ef652c1350761823",
      "Timestamp": "1376735651302",
      "Longitude": "10.837502",
      "Latitude": "49.828925",
      "HorizontalAccuracy": "50.00",
      "Slogan": "hello miataru"
    }
  ]
}
```

**Subscribe to live current-location updates:**
```javascript
const socket = new WebSocket('wss://service.miataru.com/v1/ws/location');

socket.addEventListener('open', () => {
  socket.send(JSON.stringify({
    type: 'subscribe',
    MiataruConfig: {
      RequestMiataruDeviceID: 'requesting-device-id',
      RequestMiataruDeviceKey: 'optional-requester-key'
    },
    MiataruGetLocation: [
      { Device: 'target-device-id' }
    ]
  }));
});
```

**Delete all location data for a device:**
```bash
curl -H 'Content-Type: application/json' -X POST 'http://localhost:8090/v1/DeleteLocation' \
  -d '{"MiataruDeleteLocation":{"Device":"7b8e6e0ee5296db345162dc2ef652c1350761823"}}'
```

**Delete location data with DeviceKey (API 1.1):**
```bash
curl -H 'Content-Type: application/json' -X POST 'http://localhost:8090/v1/DeleteLocation' \
  -d '{"MiataruDeleteLocation":{"Device":"7b8e6e0ee5296db345162dc2ef652c1350761823","DeviceKey":"your-device-key-here"}}'
```

**Get location in GeoJSON format:**
```bash
curl -H 'Content-Type: application/json' -X POST 'http://localhost:8090/v1/GetLocationGeoJSON' \
  -d '{"MiataruGetLocation":[{"Device":"7b8e6e0ee5296db345162dc2ef652c1350761823"}]}'
```

**Set device slogan (API 1.1):**
```bash
curl -H 'Content-Type: application/json' -X POST 'http://localhost:8090/v1/setDeviceSlogan' \
  -d '{"MiataruSetDeviceSlogan":{"DeviceID":"7b8e6e0ee5296db345162dc2ef652c1350761823","DeviceKey":"your-device-key-here","Slogan":"hello miataru"}}'
```

**Get device slogan (API 1.1):**
```bash
curl -H 'Content-Type: application/json' -X POST 'http://localhost:8090/v1/getDeviceSlogan' \
  -d '{"MiataruGetDeviceSlogan":{"DeviceID":"7b8e6e0ee5296db345162dc2ef652c1350761823","RequestDeviceID":"requesting-device-id","RequestDeviceKey":"requesting-device-key"}}'
```

**Get device security status (API 1.1):**
```bash
curl -H 'Content-Type: application/json' -X POST 'http://localhost:8090/v1/getDeviceSecurityStatus' \
  -d '{"MiataruGetDeviceSecurityStatus":{"DeviceID":"7b8e6e0ee5296db345162dc2ef652c1350761823","RequestDeviceID":"requesting-device-id","RequestDeviceKey":"requesting-device-key"}}'
```

**Get allowed devices list (API 1.1):**
```bash
curl -H 'Content-Type: application/json' -X POST 'http://localhost:8090/v1/getAllowedDeviceList' \
  -d '{"MiataruGetAllowedDeviceList":{"DeviceID":"7b8e6e0ee5296db345162dc2ef652c1350761823","DeviceKey":"your-device-key-here"}}'
```

## Endpoint Behavior Reference

This section fills in the operational details that are easy to miss when only looking at the short endpoint list above.

### UpdateLocation

- Request wrapper: `MiataruLocation` plus optional `MiataruConfig`
- Accepts a single location object or an array of locations
- Required location fields: `Device`, `Timestamp`, `Longitude`, `Latitude`, `HorizontalAccuracy`
- Optional location fields: `Speed`, `BatteryLevel`, `Altitude`, `DeviceKey`
- If the target device already has a DeviceKey configured, `DeviceKey` becomes mandatory for writes
- With `MiataruConfig.EnableLocationHistory = "true"`, every submitted point is pushed into history and trimmed to `maximumNumberOfHistoryItems`
- Without history, only the most recent point is stored and expires after `LocationDataRetentionTime` minutes
- Response: `MiataruResponse: "ACK"` plus a fish-style `MiataruVerboseResponse`

### GetLocation

- Request wrapper: `MiataruGetLocation` plus mandatory `MiataruConfig.RequestMiataruDeviceID`
- Accepts an array of target devices and returns one entry per requested device
- If an allowed-devices list is enabled and the requester is not allowed, the response entry is `null`
- Successful reads against an existing target record visitor history unless the requester ID is empty or equal to the target device ID
- If the target device has a slogan, the returned location object includes `Slogan`

### WebSocket Location Subscriptions

- Endpoint: `/v1/ws/location`
- Clients send a JSON `subscribe` message with `MiataruConfig` and `MiataruGetLocation`, matching the `GetLocation` request shape.
- One WebSocket connection can subscribe to multiple target devices.
- Authorization matches `GetLocation`: requester key validation follows `strictDeviceKeyCheck`, and each target uses the allowed-devices `hasCurrentLocationAccess` permission.
- The subscription response is `{ "type": "subscription", "MiataruLocation": [...] }`, preserving request order and using `null` for denied, unknown, or unavailable targets.
- Future location update messages are the Miataru location object itself with no wrapper metadata.
- When `UpdateLocation` receives a bulk `MiataruLocation` array, every validated point is forwarded in request order with its original `Timestamp`, even when history is disabled and only the final point is stored as last-known location.
- Access is rechecked before every pushed update, so allowed-device revocation stops future messages.
- Active subscriptions refresh the target device's visitor-history entry periodically so owners can see that a requester is currently watching.
- Browser WebSocket upgrades use the same configured origin allowlist as CORS; native clients without an `Origin` header are accepted.
- DeviceKeys must be sent inside the subscription JSON payload, never in the WebSocket URL query string.

### GetLocationHistory

- Request wrapper: `MiataruGetLocationHistory` plus mandatory `MiataruConfig.RequestMiataruDeviceID`
- Supported request formats:
  - JSON object such as `{ "Device": "abc", "Amount": 50 }`
  - Legacy string form such as `"Device=abc&Amount=50"`
- `Amount` must be an integer greater than or equal to `1`
- Access control follows the history permission in the allowed-devices list
- When access is denied, the server returns an empty `MiataruLocation` array instead of a permission-specific payload
- Response metadata lives in `MiataruServerConfig.MaximumNumberOfLocationUpdates` and `MiataruServerConfig.AvailableDeviceLocationUpdates`

### GetVisitorHistory

- Request wrapper: `MiataruGetVisitorHistory`
- Requires `Device` and `Amount`; `DeviceKey` is required only when the target device has a stored DeviceKey
- Returns `MiataruVisitors`
- Entries where `visitor.DeviceID` equals the target device are filtered out of the response
- The meaning of `maximumNumberOfLocationVistors` depends on `recordDetailedVisitorHistory`

### GetLocationGeoJSON

- Available as `POST /v1/GetLocationGeoJSON` and `GET /v1/GetLocationGeoJSON/:id`
- Returns a single GeoJSON `Feature`
- If the target device has a configured DeviceKey, the endpoint returns `401 Unauthorized`
- This endpoint does not use allowed-devices logic or visitor-history recording

### DeviceKey Management

#### setDeviceKey

- Request wrapper: `MiataruSetDeviceKey`
- Required fields: `DeviceID`, `NewDeviceKey`
- Optional field: `CurrentDeviceKey`
- First-time setup works without `CurrentDeviceKey` for IDs outside the [DeviceKey enrollment blocklist](docs/API_1.1_SECURITY.md#first-time-devicekey-setup-blocklist). Listed IDs receive `403 Forbidden` on first-time setup.
- Rotating an existing key requires the correct `CurrentDeviceKey`

#### Example

```json
{
  "MiataruSetDeviceKey": {
    "DeviceID": "my-device-123",
    "CurrentDeviceKey": "old-key-if-one-exists",
    "NewDeviceKey": "new-secret"
  }
}
```

### Allowed Devices List

#### setAllowedDeviceList

- Request wrapper: `MiataruSetAllowedDeviceList`
- Requires owner authentication with `DeviceID` and `DeviceKey`
- `allowedDevices` must be an array with at most 256 entries
- Each entry uses:
  - `DeviceID`
  - `hasCurrentLocationAccess`
  - `hasHistoryAccess`
- Missing boolean flags default to `false`
- Sending an empty array disables the ACL for that device completely

#### getAllowedDeviceList

- Request wrapper: `MiataruGetAllowedDeviceList`
- Uses the same owner authentication pair (`DeviceID` + `DeviceKey`)
- Returns `MiataruAllowedDeviceList.DeviceID`
- Returns `MiataruAllowedDeviceList.IsAllowedDeviceListEnabled`
- Returns `MiataruAllowedDeviceList.allowedDevices`

#### Example

```json
{
  "MiataruSetAllowedDeviceList": {
    "DeviceID": "owner-device",
    "DeviceKey": "owner-secret",
    "allowedDevices": [
      {
        "DeviceID": "friend-1",
        "hasCurrentLocationAccess": true,
        "hasHistoryAccess": false
      },
      {
        "DeviceID": "friend-2",
        "hasCurrentLocationAccess": true,
        "hasHistoryAccess": true
      }
    ]
  }
}
```

### Device Slogan And Security Status

#### setDeviceSlogan

- Request wrapper: `MiataruSetDeviceSlogan`
- Requires `DeviceID`, `DeviceKey`, `Slogan`
- The target device must already have a DeviceKey configured
- `Slogan` must be a string with a maximum of 40 characters and no control characters

#### getDeviceSlogan

- Request wrapper: `MiataruGetDeviceSlogan`
- Requires `DeviceID`, `RequestDeviceID`, `RequestDeviceKey`
- The requesting device must itself have a configured DeviceKey and provide the correct key
- Reads are independent from the allowed-devices list
- Successful reads on existing slogans are recorded in visitor history

#### getDeviceSecurityStatus

- Request wrapper: `MiataruGetDeviceSecurityStatus`
- Requires `DeviceID`, `RequestDeviceID`, `RequestDeviceKey`
- Returns whether the target device has a stored DeviceKey
- Returns whether the target device currently has an enabled allowed-devices list
- Successful reads are recorded in visitor history only when the target device has a current location entry

### Other HTTP Behavior

- `GET /` returns a plain-text service banner
- `GET /robots.txt` returns a permissive robots file
- Unsupported methods on API endpoints return `405 Method Not Supported`
- `OPTIONS` requests on API endpoints return `204`
- Invalid JSON and other request parsing problems are logged with body fingerprints to help operational debugging

## DeleteLocation API

The DeleteLocation API allows you to permanently delete all location data associated with a specific device.

**API 1.1 Security**: If a DeviceKey has been set for a device (via `/v1/setDeviceKey`), the `DeviceKey` parameter must be provided in the request. See [API 1.1 Security Documentation](docs/API_1.1_SECURITY.md) for details.

### Request Format
```json
{
  "MiataruDeleteLocation": {
    "Device": "device-id-here",
    "DeviceKey": "your-device-key-here"
  }
}
```

**Note**: `DeviceKey` is optional and only required if a DeviceKey has been set for the device.

### Response Format
```json
{
  "MiataruResponse": "ACK",
  "MiataruVerboseResponse": "Location data deleted for device: device-id-here",
  "MiataruDeletedCount": 3
}
```

### What Gets Deleted
- **Last Known Location**: Current location data
- **Location History**: Complete location history (if enabled)
- **Visitor History**: Visitor tracking data

### Example Usage
```bash
# Delete all location data for a device (no DeviceKey)
curl -H 'Content-Type: application/json' -X POST 'http://localhost:8090/v1/DeleteLocation' \
  -d '{"MiataruDeleteLocation":{"Device":"my-device-123"}}'

# Delete location data with DeviceKey (API 1.1)
curl -H 'Content-Type: application/json' -X POST 'http://localhost:8090/v1/DeleteLocation' \
  -d '{"MiataruDeleteLocation":{"Device":"my-device-123","DeviceKey":"your-device-key-here"}}'
```

For detailed documentation, see [DELETE_LOCATION_API.md](docs/DELETE_LOCATION_API.md).

## CORS Configuration

The server includes configurable CORS (Cross-Origin Resource Sharing) middleware for web applications:

### Default Configuration
```javascript
cors: {
    allowedOrigins: ["http://localhost:3000", "http://localhost:8080", "https://miataru.com"]
}
```

### Custom CORS Setup
Add to your configuration file:
```javascript
module.exports = {
    // ... other config
    cors: {
        allowedOrigins: [
            "http://localhost:3000",
            "https://yourdomain.com",
            "https://app.yourdomain.com"
        ]
    }
};
```

### CORS Features
- **Origin Validation**: Only allows requests from configured origins
- **Credentials Support**: Supports authenticated requests
- **Method Support**: GET, POST, PUT, DELETE, OPTIONS
- **Header Support**: Content-Type, Authorization, X-Requested-With
- **Preflight Handling**: Automatic OPTIONS request handling

## Rate Limiting

The server includes configurable rate limiting for both inbound HTTP requests and Redis operations to help protect the service under load.

### HTTP Request Limiting

Requests are tracked per client IP address. Each IP can use a limited number of concurrent connections while additional requests wait in a bounded queue. The defaults can be adjusted in `config/default.js` or your own configuration file:

```javascript
rateLimiting: {
    http: {
        enabled: true,
        maxConcurrentPerIp: 10,      // Maximum in-flight requests allowed per IP
        maxQueuePerIp: 50,           // Additional requests queued per IP
        queueTimeoutMs: 0,           // Optional timeout (0 keeps waiting indefinitely)
        rejectionStatusCode: 429,    // Status code returned when the queue is full
        rejectionMessage: 'Too Many Requests',
        timeoutMessage: 'Request timed out while waiting in rate limit queue'
    },
    // ...
}
```

If the queue limit is exceeded the server responds with HTTP 429 and the configured message. Requests that wait longer than `queueTimeoutMs` are also rejected.

### Redis Concurrency Limiting

Redis commands are throttled with a global concurrency limiter to avoid overwhelming the datastore. Configuration is available under the same `rateLimiting` section:

```javascript
rateLimiting: {
    // ...
    redis: {
        enabled: true,
        maxConcurrent: 50,       // Parallel Redis commands allowed
        maxQueue: 100,           // Additional queued Redis commands
        queueTimeoutMs: 30000    // Time to wait before failing a queued command
    }
}
```

When the queue is full, Redis operations fail fast with an error indicating the concurrency limit was exceeded. Operations that wait longer than `queueTimeoutMs` are rejected with a timeout error.

## Visitor History Configuration

The server tracks which devices have accessed location data for other devices. This visitor history can be configured to control how entries are recorded and stored.

### Configuration Options

#### `maximumNumberOfLocationVistors`

Maximum number of visitor entries to store per device. The behavior depends on the `recordDetailedVisitorHistory` setting:

- **Default**: `10`
- **Type**: Number
- **Note**: This is +1 (starts with 0), so 10 means 11 entries max
- **When `recordDetailedVisitorHistory: false`**: This is the maximum number of **unique devices** that can be tracked (one entry per device)
- **When `recordDetailedVisitorHistory: true`**: This is the maximum number of **total entries** (multiple entries per device allowed)

```javascript
module.exports = {
    maximumNumberOfLocationVistors: 10
};
```

#### `addEmptyVisitorDeviceIDtoVisitorHistory`

Whether to record visitors that don't have a device ID (empty `RequestMiataruDeviceID`).

- **Default**: `false`
- **Type**: Boolean
- **When `false`**: Unknown visitors (empty device ID) are not recorded
- **When `true`**: All visitors are recorded, even without device IDs

```javascript
module.exports = {
    addEmptyVisitorDeviceIDtoVisitorHistory: false
};
```

#### `recordDetailedVisitorHistory`

Controls how visitor history entries are recorded.

- **Default**: `false` (OFF mode)
- **Type**: Boolean
- **When `false` (OFF mode)**: 
  - Each accessing device is only recorded once with its most recent access information
  - If the same device accesses the location again, its existing entry is replaced with the new timestamp and information
  - Only the newest entry per device is kept - older entries for the same device are discarded
  - The `maximumNumberOfLocationVistors` limit applies to the number of **unique devices** (not total entries)
  - This mode is more storage-efficient and shows only unique visitors with their latest access time
- **When `true` (ON mode)**: 
  - Every access to a location is recorded as a separate history entry with a timestamp
  - Multiple entries per device are allowed
  - The `maximumNumberOfLocationVistors` limit applies to the **total number of entries** (across all devices)
  - This mode provides a complete audit trail of all accesses but uses more storage

```javascript
module.exports = {
    recordDetailedVisitorHistory: false  // OFF mode (default)
};
```

### Complete Configuration Example

```javascript
module.exports = {
    // ... other configuration
    
    // Visitor History Configuration
    maximumNumberOfLocationVistors: 10,
    addEmptyVisitorDeviceIDtoVisitorHistory: false,
    recordDetailedVisitorHistory: false  // OFF mode (default)
};
```

### Use Cases

#### `recordDetailedVisitorHistory: false` (Recommended for most use cases)

Use this mode when:
- You want to track unique visitors and their last access time
- Storage efficiency is important
- You only need to know "who visited" and "when they last visited"

Example: A location sharing app where you want to see which friends have checked your location, with their most recent access time.

#### `recordDetailedVisitorHistory: true`

Use this mode when:
- You need a complete audit trail of all accesses
- You want to analyze access patterns over time
- You need to track frequency of visits per device

Example: A security monitoring system where you need to log every access attempt with timestamps for compliance or analysis.

## Docker

You can use the included Dockerfile to build your own docker image for running a miataru server.

It uses the official `node:26-alpine` image and installs the dependencies recorded in `package-lock.json` with `npm ci`.

To use run the docker build:
```bash
docker build -t miataru .
```

And run the image:
```bash
docker run -it -d --name miataru -p 3101:8090 miataru
```

It is going to use the default config, which is fakeredis right now. To use proper Redis and more complex
configurations please change the configuration and in such a case link the miataru container to a redis container.


### Configuration

Configurations are stored in `./config/`. 

A configuration file has to be a javascript file that exports a object (following the commonJS directive):
```
module.exports = {
  myFooKey: 'foo',
  myBarKey: {
    spam: 'eggs'
  }
}
```

The standard configuration `default.js` will always be loaded. 
In addition environment specific configs can be specified denoted by `{envName}.js`.
For development you can specify a user specific configuration in the form of `user.{userName}.js`.
This only works when the environment variable `NODE_ENV` is set to `development`.

In addition a external configuration can be speciefied via a command line parameter that comes in handy for production when you don't want to checkin sensibel access credentials into source control. The specified path has to be absolute.  
`node server.js --externalconfig=/etc/miataru/config.js`

All other command line parameters get merged into the configuration.

## Demo Tools

- `dev/extractMiataruGPX` fetches Miataru location history and exports it as GPX.
- `dev/websocket-mqtt-bridge` subscribes to `/v1/ws/location` and forwards live location updates to MQTT. It includes a JSON config file format, DeviceKey bootstrap for the bridge client, local run instructions, and a Dockerfile for containerized use.

## RequestLocation Validation

The Miataru server validates all location data through the `RequestLocation` model to ensure data integrity and proper API usage.

### Required Properties

The following properties are **required** for all location updates:

- `Device` - Device identifier
- `Timestamp` - Unix timestamp of the location
- `Longitude` - Longitude coordinate
- `Latitude` - Latitude coordinate  
- `HorizontalAccuracy` - Accuracy of the location data

### Optional Properties (New Fields)

The following properties are **optional** and default to `-1` when not provided:

- `Speed` - Speed in appropriate units
- `BatteryLevel` - Battery level percentage
- `Altitude` - Altitude above sea level

### Validation Behavior

| Scenario | Behavior | Error |
|----------|----------|-------|
| Missing required property | Throws `BadRequestError` | `Missing RequestProperty {property} in location` |
| Required property = `null` | Throws `BadRequestError` | `Missing RequestProperty {property} in location` |
| Required property = `false` | **Accepted** (backward compatibility) | None |
| Valid required property | Accepted | None |
| Optional property omitted | Defaults to `-1` | None |
| Optional property = `-1` | Accepted (excluded from response) | None |

### Example Usage

```javascript
// Valid location update with all fields
{
  "Device": "my-device-123",
  "Timestamp": "1376735651302", 
  "Longitude": "10.837502",
  "Latitude": "49.828925",
  "HorizontalAccuracy": "50.00",
  "Speed": "25.5",
  "BatteryLevel": "85",
  "Altitude": "120.5"
}

// Valid location update with only required fields
{
  "Device": "my-device-123",
  "Timestamp": "1376735651302",
  "Longitude": "10.837502", 
  "Latitude": "49.828925",
  "HorizontalAccuracy": "50.00"
  // Speed, BatteryLevel, Altitude will default to -1
}

// Invalid - missing required property
{
  "Device": "my-device-123",
  "Timestamp": "1376735651302",
  "Longitude": "10.837502",
  "Latitude": "49.828925"
  // Missing HorizontalAccuracy - will throw BadRequestError
}
```

## Backward Compatibility

The Miataru server maintains broad backward compatibility with previous versions, with GetLocation/GetLocationHistory requiring `RequestMiataruDeviceID`:

### Legacy Client Support

- **Old format requests** without new fields (`Speed`, `BatteryLevel`, `Altitude`) are fully supported
- **Legacy API endpoints** (`/UpdateLocation`, `/GetLocation`) continue to work alongside v1 endpoints
- **Data type compatibility** - both string and numeric values are accepted for all fields
- **Zero values** are properly handled for new fields

### Validation Compatibility

- **`false` values** for required properties are accepted (maintains compatibility with older clients)
- **Missing properties** still properly throw validation errors
- **New field behavior** remains unchanged (default to `-1` when omitted)

### Migration Notes

Existing clients typically do not need changes, except for GetLocation/GetLocationHistory which now require `RequestMiataruDeviceID`. The server will:

1. Accept requests in the old format without new fields (aside from the required `RequestMiataruDeviceID` in GetLocation/GetLocationHistory)
2. Accept requests with `false` values for required properties  
3. Continue to validate missing properties and throw appropriate errors
4. Handle new fields gracefully when provided

## Testing

The Miataru server includes comprehensive test suites covering all functionality:

### Test Commands
```bash
# Run all tests
npm run test:all

# Run only unit tests
npm test

# Run only integration tests
npm run test:integration

# Run tests with Makefile (legacy)
make run-all-tests
```

### Test Coverage
- **Unit Tests**: Model validation, data handling, response generation
- **Integration Tests**: Complete API workflow testing
- **Backward Compatibility Tests**: Legacy client support verification
- **CORS Tests**: Cross-origin request handling
- **New Fields Tests**: Enhanced location data with Speed, BatteryLevel, Altitude
- **DeleteLocation Tests**: Data deletion functionality
- **Error Handling Tests**: Invalid request scenarios
- **Security Tests**: DeviceKey authentication and allowed devices access control (API 1.1)
- **Device Slogan Tests**: Validation, authentication and visitor-history behavior for slogan APIs

### Test Files Structure
```
tests/
├── unit/                    # Unit tests for individual components
│   ├── dataHolder.tests.js
│   ├── requestDevice.tests.js
│   ├── requestLocationIntegration.tests.js
│   ├── responseDeleteLocation.tests.js
│   ├── responseLocationGeoJSON.tests.js
│   ├── deviceKey.tests.js
│   ├── allowedDevices.tests.js
│   ├── requestSetDeviceKey.tests.js
│   └── requestSetAllowedDeviceList.tests.js
├── integration/             # Integration tests for API endpoints
│   ├── api.tests.js
│   ├── backwardCompatibility.tests.js
│   ├── cors.tests.js
│   ├── deleteLocation.tests.js
│   ├── newFields.tests.js
│   ├── unknownDevice.tests.js
│   ├── deviceKey.tests.js
│   └── allowedDevices.tests.js
└── testFiles/              # Test utilities and mock data
    └── calls.js
```

## Dependencies

### Runtime and Core Dependencies

| Component | Version | Purpose |
| --- | --- | --- |
| Node.js | >= 26.0.0 | Server and development-tool runtime |
| Express | ^5.3.0 | HTTP framework |
| Redis npm client | ^6.3.0 | Redis access with RESP2 and callback compatibility |
| FakeRedis | ^2.0.0 | In-memory development and test backend |
| WebSocket (`ws`) | ^8.22.0 | Location subscriptions |
| Body-parser | ^2.4.0 | Request parsing |
| Yargs | ^18.2.0 | Command-line configuration |
| Mocha / Chai / Supertest | ^12.0.3 / ^6.3.0 / ^7.3.1 | Test tooling |

The bundled Statistics UI Redis image is `redis:8.10.1-alpine`. The main server's Dockerfile does not start a Redis server; configure an external Redis instance for production. See [package.json](package.json) for all dependency ranges and the lockfiles for resolved versions.

Redis server versions and the Redis npm client have independent version numbers. For existing RDB/AOF files, follow the [3.0 migration guide](docs/MIGRATION_V3.md); upgrading the client does not migrate the Redis server or its data.

## Changelog

Changelog policy:
- Keep [`CHANGELOG.md`](CHANGELOG.md) updated for every release-relevant change.
- Add ongoing work under `## [Unreleased]` and move it into a versioned section when `package.json` is bumped.
- Keep changelog entries in English.

### Version 3.1.0 (Latest) - 2026-12-26

Updates `ws`, `glob`, `minimatch`, and `serialize-javascript` to address security advisories. See the [full changelog](CHANGELOG.md).

### Version 3.0.1 - 2026-12-12

Adds a [DeviceKey enrollment blocklist](docs/API_1.1_SECURITY.md#first-time-devicekey-setup-blocklist) for reserved IDs. See the [full changelog](CHANGELOG.md).

### Version 3.0.0 - 2026-10-22

Node.js 26 baseline, current dependencies including Express 5 and Redis client 6, Redis credentials support, and password-protected Statistics UI cache. The protocol remains API 1.1. See the [release notes](docs/RELEASE_NOTES_V3.md) and [full changelog](CHANGELOG.md).

### Version 2.4.0 - API 1.1

#### Security & Privacy Features
- **DeviceKey Authentication**: Protect write operations and visitor history access
- **Allowed Devices List**: Granular access control for location data sharing
- **strictDeviceKeyCheck (Default: true)**: Enforces requester DeviceKey validation in GetLocation when requester has a configured DeviceKey
- **Broad Backward Compatibility**: Most API 1.0 clients continue to work (GetLocation/GetLocationHistory require `RequestMiataruDeviceID`)

#### New Endpoints
- **POST** `/v1/setDeviceKey` - Set or change device key
- **POST** `/v1/setAllowedDeviceList` - Manage allowed devices list
- **POST** `/v1/setDeviceSlogan` - Set optional device slogan (max 40 chars)
- **POST** `/v1/getDeviceSlogan` - Retrieve optional device slogan
- **POST** `/v1/getDeviceSecurityStatus` - Retrieve DeviceKey/ACL status for a target device

#### Enhanced Endpoints
- **UpdateLocation**: Optional DeviceKey parameter for authentication
- **GetVisitorHistory**: Optional DeviceKey parameter for authentication
- **GetLocation**: Requires `RequestMiataruDeviceID`; optional `RequestMiataruDeviceKey` is validated in strict mode before allowed-device checks
- **GetLocation Response**: Returns optional `Slogan` per location entry when configured for the target device
- **GetLocationHistory**: Requires `RequestMiataruDeviceID` and supports access control via allowed devices list
- **GetLocationGeoJSON**: Returns 401 when DeviceKey is set (security measure)

#### Documentation
- **API 1.1 Security Documentation**: Comprehensive guide to security features
- **iOS Client Adoption Guide**: Step-by-step migration instructions
- **Swagger 1.1 Specification**: Complete API documentation
- **Compatibility Assessment**: Detailed backward compatibility analysis

#### Testing
- **DeviceKey Tests**: Unit and integration tests for DeviceKey functionality
- **Allowed Devices Tests**: Unit and integration tests for access control
- **Security Tests**: Comprehensive security scenario coverage
- **Backward Compatibility Tests**: Enhanced to cover API 1.0/1.1 scenarios

### Version 1.1.0

#### New Features
- **DeleteLocation API**: Complete data deletion functionality for devices
- **CORS Support**: Configurable cross-origin resource sharing middleware
- **Enhanced Location Fields**: Support for Speed, BatteryLevel, and Altitude
- **API Versioning**: v1 endpoints alongside legacy endpoints for better compatibility
- **Modern Redis Support**: Updated Redis client for Redis v4+ compatibility

#### Improvements
- **Node.js 20+ Support**: Modernized for current runtime baseline
- **Enhanced Testing**: Comprehensive test suite with 500+ tests
- **Better Error Handling**: Improved validation and error responses
- **Security Updates**: Fixed critical vulnerabilities in dependencies
- **Backward Compatibility**: Full support for legacy clients

#### Technical Updates
- **Express.js 4.18.2**: Updated web framework
- **Redis 4.6.10**: Modern Redis client with compatibility layer
- **Yargs 17.7.2**: Secure command-line argument parsing
- **Comprehensive CORS**: Origin validation, credentials support, preflight handling

#### API Enhancements
- **New Endpoints**: `/v1/DeleteLocation` for data management
- **GeoJSON Support**: Enhanced GeoJSON responses with new fields
- **Input Validation**: Robust validation with backward compatibility
- **Response Models**: Improved response structures and error handling

#### Testing & Quality
- **Unit Tests**: 200+ unit tests for all components
- **Integration Tests**: 300+ integration tests for API workflows
- **Backward Compatibility Tests**: Legacy client support verification
- **CORS Tests**: Cross-origin request handling validation
- **Error Handling Tests**: Comprehensive error scenario coverage
