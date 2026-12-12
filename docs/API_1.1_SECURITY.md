# Miataru API 1.1 Security Features

## Overview

API version 1.1 introduces security and privacy enhancements to the Miataru server while maintaining broad backward compatibility with API 1.0 clients (GetLocation/GetLocationHistory now require `RequestMiataruDeviceID`). These features include:

1. **RequestMiataruDeviceID (Mandatory)** - Required identifier for all GetLocation and GetLocationHistory requests
2. **RequestMiataruDeviceKey (Optional)** - Optional requester key in GetLocation `MiataruConfig`
3. **DeviceKey Authentication** - Protects write operations and visitor history access
4. **Allowed Devices List** - Granular access control for location data sharing
5. **strictDeviceKeyCheck (Default: true)** - Enforces strict requester authentication in GetLocation
6. **Device Slogan Endpoints** - `setDeviceSlogan` and `getDeviceSlogan` with mandatory DeviceKey-based authentication
7. **Device Security Status Endpoint** - `getDeviceSecurityStatus` for authenticated status checks (`HasDeviceKey`, `IsAllowedDeviceListEnabled`)
8. **Allowed Devices List Read Endpoint** - `getAllowedDeviceList` for authenticated owner reads of the stored ACL

## RequestMiataruDeviceID (Mandatory in API 1.1)

**BREAKING CHANGE:** Starting with API 1.1, `RequestMiataruDeviceID` is now **mandatory** for all `GetLocation` and `GetLocationHistory` requests. Requests without this field will return a 400 Bad Request error.

### Purpose

The `RequestMiataruDeviceID` identifies the device making the request. This is used for:
- Access control (allowed devices list)
- Visitor history tracking
- Security auditing

All incoming DeviceID-style fields must not contain `:`. This applies to target IDs (`Device`, `DeviceID`), requester IDs (`RequestMiataruDeviceID`, `RequestDeviceID`) and allowlist entries. Requests that contain `:` in these identifiers return `400 Bad Request`.

### Usage

Include `RequestMiataruDeviceID` in the `MiataruConfig` object:

**GetLocation:**
```json
{
  "MiataruConfig": {
    "RequestMiataruDeviceID": "your-client-identifier",
    "RequestMiataruDeviceKey": "optional-requester-device-key"
  },
  "MiataruGetLocation": [
    {
      "Device": "target-device-id"
    }
  ]
}
```

`RequestMiataruDeviceKey` is optional in payloads. It is evaluated in `GetLocation` when:
- `strictDeviceKeyCheck` is enabled (default: `true`)
- and `RequestMiataruDeviceID` has a DeviceKey configured on the server

For compatibility, alias field names `requestingDeviceID` and `requestingDeviceKey` are also accepted by the server parser.

**GetLocationHistory:**
```json
{
  "MiataruConfig": {
    "RequestMiataruDeviceID": "your-client-identifier"
  },
  "MiataruGetLocationHistory": {
    "Device": "target-device-id",
    "Amount": "10"
  }
}
```

### Migration

**For existing clients:** Update all `GetLocation` and `GetLocationHistory` requests to include `RequestMiataruDeviceID` in the `MiataruConfig` object. The identifier can be:
- A unique device ID
- An application identifier
- Any opaque string that identifies the requesting client and does not contain `:`

**Error Response:**
```json
{
  "error": "Bad Request: RequestMiataruDeviceID is required"
}
```

## DeviceKey Concept

The DeviceKey is a 256-character unicode string that acts as a password for a device. Once set, it must be provided for:

- **UpdateLocation** - Writing location data to the server
- **DeleteLocation** - Deleting all location data for a device
- **GetVisitorHistory** - Accessing visitor history information
- **setDeviceSlogan** - Setting a device slogan
- **getDeviceSlogan** - Reading a device slogan (authenticated requester pair required)
- **getDeviceSecurityStatus** - Reading target DeviceKey/ACL status (authenticated requester pair required)
- **getAllowedDeviceList** - Reading the current ACL for the target device (owner authentication required)

Validation rules:
- Required DeviceKey fields must be strings, non-empty, and at most 256 characters
- Optional DeviceKey fields may be omitted, sent as `null`, or sent as an empty string

## strictDeviceKeyCheck for GetLocation Reads

The server option `strictDeviceKeyCheck` controls whether `GetLocation` validates the requester's DeviceKey.

- **Default:** `true`
- **When enabled:** For every `GetLocation` request, the server checks whether `RequestMiataruDeviceID` has a DeviceKey configured.
- **If requester has a DeviceKey configured:** `MiataruConfig.RequestMiataruDeviceKey` must match that key or the request fails with `403 Forbidden`.
- **If requester has no DeviceKey configured:** Request proceeds normally.
- **When disabled (`false`):** `RequestMiataruDeviceKey` is accepted but not validated for `GetLocation`.

### Setting a DeviceKey

Use the `/v1/setDeviceKey` endpoint to set or change a device key:

**First-time setup (no existing key):**
```json
{
  "MiataruSetDeviceKey": {
    "DeviceID": "your-device-id",
    "CurrentDeviceKey": null,
    "NewDeviceKey": "your-secure-key-here"
  }
}
```

**Changing an existing key:**
```json
{
  "MiataruSetDeviceKey": {
    "DeviceID": "your-device-id",
    "CurrentDeviceKey": "old-key",
    "NewDeviceKey": "new-key"
  }
}
```

#### First-time DeviceKey setup blocklist

The server setting `deviceKeyEnrollmentBlockedIds` in `config/default.js` lists the device IDs that receive `403 Forbidden` when they try to set a DeviceKey for the first time. The rule applies to `/v1/setDeviceKey` and `/setDeviceKey` independently of `strictDeviceKeyCheck`. IDs are matched exactly, including case.

The default list contains the shared web client IDs and the public demo device ID.

- `webclient`
- `WEBCLIENT`
- `BF0160F5-4138-402C-A5F0-DEB1AA1F4216`

To add IDs in a deployment configuration, include the three default entries followed by the additional IDs. Existing keys on listed IDs still require the correct `CurrentDeviceKey` for rotation. A keyless listed ID can still be used as a requester under the target device's usual access rules.

### Using DeviceKey in UpdateLocation

When a DeviceKey is set for a device, it must be included in each `MiataruLocation` element:

```json
{
  "MiataruConfig": {
    "EnableLocationHistory": "False",
    "LocationDataRetentionTime": "30"
  },
  "MiataruLocation": [
    {
      "Device": "your-device-id",
      "DeviceKey": "your-secure-key-here",
      "Timestamp": "1376735651302",
      "Longitude": "10.837502",
      "Latitude": "49.828925",
      "HorizontalAccuracy": "50.00"
    }
  ]
}
```

**Important:** The DeviceKey parameter should be placed right under the Device parameter in the MiataruLocation array element.

### Using DeviceKey in DeleteLocation

When a DeviceKey is set for a device, it must be included in the request:

```json
{
  "MiataruDeleteLocation": {
    "Device": "your-device-id",
    "DeviceKey": "your-secure-key-here"
  }
}
```

**Important:** The DeviceKey parameter should be placed right under the Device parameter in the MiataruDeleteLocation object.

### Using DeviceKey in GetVisitorHistory

When a DeviceKey is set for a device, it must be included in the request:

```json
{
  "MiataruGetVisitorHistory": {
    "Device": "your-device-id",
    "Amount": "10",
    "DeviceKey": "your-secure-key-here"
  }
}
```

### Using DeviceKey in setDeviceSlogan

`setDeviceSlogan` requires that the target device already has a configured DeviceKey and that the provided `DeviceKey` matches:

```json
{
  "MiataruSetDeviceSlogan": {
    "DeviceID": "your-device-id",
    "DeviceKey": "your-secure-key-here",
    "Slogan": "my slogan up to 40 chars"
  }
}
```

### Using DeviceKey in getDeviceSlogan

`getDeviceSlogan` requires requester authentication with `RequestDeviceID` + `RequestDeviceKey` (both required, requester key must be configured and valid):

```json
{
  "MiataruGetDeviceSlogan": {
    "DeviceID": "target-device-id",
    "RequestDeviceID": "requesting-device-id",
    "RequestDeviceKey": "requesting-device-key"
  }
}
```

Allowed devices list is not evaluated for this endpoint. Successful reads on existing slogans are recorded in the target device's visitor history (analogous to GetLocation).

### Using DeviceKey in getDeviceSecurityStatus

`getDeviceSecurityStatus` requires requester authentication with `RequestDeviceID` + `RequestDeviceKey` (both required, requester key must be configured and valid):

```json
{
  "MiataruGetDeviceSecurityStatus": {
    "DeviceID": "target-device-id",
    "RequestDeviceID": "requesting-device-id",
    "RequestDeviceKey": "requesting-device-key"
  }
}
```

Response format:

```json
{
  "MiataruDeviceSecurityStatus": {
    "DeviceID": "target-device-id",
    "HasDeviceKey": true,
    "IsAllowedDeviceListEnabled": false
  }
}
```

Behavior notes:
- Unknown target devices return HTTP 200 with `HasDeviceKey: false` and `IsAllowedDeviceListEnabled: false`
- Allowed devices list is not used as an access gate for this endpoint; it is only reported as status
- Visitor history is recorded only when the target device has a current location entry

### Using DeviceKey in getAllowedDeviceList

`getAllowedDeviceList` requires owner authentication with `DeviceID` + `DeviceKey`. It follows the same compatibility behavior as `setAllowedDeviceList`: the `DeviceKey` field is required in the payload, and if no DeviceKey is configured yet for the target device the request is still accepted.

```json
{
  "MiataruGetAllowedDeviceList": {
    "DeviceID": "target-device-id",
    "DeviceKey": "target-device-key"
  }
}
```

Response format:

```json
{
  "MiataruAllowedDeviceList": {
    "DeviceID": "target-device-id",
    "IsAllowedDeviceListEnabled": true,
    "allowedDevices": [
      {
        "DeviceID": "friend-device-id",
        "hasCurrentLocationAccess": true,
        "hasHistoryAccess": false
      }
    ]
  }
}
```

Behavior notes:
- Unknown target devices return HTTP 200 with `IsAllowedDeviceListEnabled: false` and `allowedDevices: []`
- The full stored ACL is returned
- The endpoint is intended for device owners and is not gated by allowed-devices rules

### Error Responses

- **403 Forbidden** - Returned when:
  - DeviceKey is required but not provided
  - DeviceKey does not match the stored key
  - CurrentDeviceKey does not match when changing an existing key

## Allowed Devices List

The allowed devices list controls which devices can access location and location history data for a specific device. This provides granular access control:

- **hasCurrentLocationAccess** - Permission to access current location via GetLocation
- **hasHistoryAccess** - Permission to access location history via GetLocationHistory

### Setting Allowed Devices List

Use the `/v1/setAllowedDeviceList` endpoint to set or update the allowed devices list:

```json
{
  "MiataruSetAllowedDeviceList": {
    "DeviceID": "your-device-id",
    "DeviceKey": "your-secure-key-here",
    "allowedDevices": [
      {
        "DeviceID": "friend-device-id",
        "hasCurrentLocationAccess": true,
        "hasHistoryAccess": false
      },
      {
        "DeviceID": "family-device-id",
        "hasCurrentLocationAccess": true,
        "hasHistoryAccess": true
      }
    ]
  }
}
```

**Important Notes:**
- The client is expected to maintain the full list on the client-side
- Always send the complete list to update (server replaces the entire list)
- Maximum 256 devices in the list
- `DeviceKey` is always required in payload. If a DeviceKey is configured for `DeviceID`, it must match; if no DeviceKey is configured yet, the request is accepted for backward compatibility.
- All involved DeviceIDs must not contain `:`

### Access Control Behavior

**GetLocation:**
- If `strictDeviceKeyCheck` is **enabled** (default): requesting devices that already have a DeviceKey configured must provide matching `MiataruConfig.RequestMiataruDeviceKey`, otherwise response is **403 Forbidden**
- If `strictDeviceKeyCheck` is **disabled**: `MiataruConfig.RequestMiataruDeviceKey` is ignored for GetLocation validation
- If allowed devices list is **not enabled**: Returns location data when `RequestMiataruDeviceID` is provided (backward compatible)
- If allowed devices list is **enabled**: Only devices with `hasCurrentLocationAccess: true` receive location data
- Devices without permission receive location as `null` (as if device doesn't exist)
- **Visitor history**: The requesting device is always recorded in the target device's visitor history when the target device exists, regardless of whether the allowed list grants access. The device owner can see all visitors (including those who did not receive location data) via GetVisitorHistory.

**WebSocket Location Subscriptions (`/v1/ws/location`):**
- WebSocket clients subscribe with the same `MiataruConfig` and `MiataruGetLocation` shape as `GetLocation`.
- One connection can subscribe to multiple target devices.
- Requester `DeviceKey` validation follows `strictDeviceKeyCheck`, exactly like `GetLocation`.
- Target authorization uses the target device's allowed-devices list and `hasCurrentLocationAccess`.
- Denied, unknown, and unavailable targets are returned as `null` in the subscription response to avoid target enumeration.
- DeviceKeys are rejected in WebSocket URL query strings; send them only inside the JSON subscription message over `wss://`.
- Access is rechecked before every pushed update, so ACL revocation stops future updates without requiring a reconnect.
- When `UpdateLocation` sends multiple location points in one request, every validated point is forwarded to authorized subscribers in request order with the original Miataru location fields and `Timestamp`.
- Active subscriptions periodically touch visitor history for existing targets so the target owner can see the active watcher. These touches update the requester's visitor entry rather than creating detailed-mode refresh spam.
- The WebSocket server enforces message-size, per-IP connection, per-socket subscription, heartbeat, slow-client, origin, and production TLS safeguards through the `websocket.*` configuration block.

Threat-model notes for operators:
- Live streaming increases the impact of requester DeviceID spoofing. For sensitive deployments, keep `strictDeviceKeyCheck` enabled and set DeviceKeys for devices that are allowed to subscribe.
- Treat reverse-proxy logs as sensitive. Do not log WebSocket payloads, and never place DeviceKeys in URLs.
- If running multiple Node.js instances, use a shared publication mechanism such as Redis Pub/Sub so `UpdateLocation` events on one instance reach subscribers connected to another instance.

**GetLocationHistory:**
- If allowed devices list is **not enabled**: Returns location history when `RequestMiataruDeviceID` is provided (backward compatible)
- If allowed devices list is **enabled**: Only devices with `hasHistoryAccess: true` receive location history
- Devices without permission receive empty history (as if history doesn't exist)
- JSON request payloads remain the standard format
- Legacy string payloads are only accepted in the unambiguous form `Device=<id>&Amount=<n>`

## Backward Compatibility

### API 1.0 Clients

**REQUIRED UPDATE:** All clients must add `RequestMiataruDeviceID` to `GetLocation` and `GetLocationHistory` requests. This is one of two breaking changes in API 1.1 (the second is the documented `GetLocationGeoJSON` 401 behavior when DeviceKey is set).

After adding `RequestMiataruDeviceID`, all other features remain backward compatible:

- Devices without DeviceKey set work exactly as before
- Devices without allowed devices list work exactly as before
- Response formats are largely unchanged; `GetLocation` may include optional `Slogan` per location entry
- Optional parameters can be omitted (`RequestMiataruDeviceKey` is only required for GetLocation when strict checks are enabled and requester key exists)
- Existing Redis data remains compatible; no stored Redis keys or values are migrated for these changes

### Migration Path

1. **Required Update**: Add `RequestMiataruDeviceID` to all GetLocation and GetLocationHistory requests
2. **Optional Migration**: Clients can opt-in to security features by setting DeviceKey
3. **Gradual Rollout**: Set DeviceKey for devices that need protection

For copy-paste request examples, see [PRACTICAL_API_1.1_EXAMPLES.md](PRACTICAL_API_1.1_EXAMPLES.md).

## Breaking Changes

### RequestMiataruDeviceID is Mandatory

**BREAKING CHANGE:** `RequestMiataruDeviceID` is now mandatory for all `GetLocation` and `GetLocationHistory` requests. Requests without this field will return 400 Bad Request.

**Impact:** All clients must update their GetLocation and GetLocationHistory requests to include `RequestMiataruDeviceID` in the `MiataruConfig` object.

**Migration:** See the [RequestMiataruDeviceID section](#requestmiatarudeviceid-mandatory-in-api-11) above for details.

### GetLocationGeoJSON

**BREAKING CHANGE:** If a DeviceKey has been set for a device, the `/v1/GetLocationGeoJSON` endpoint (both POST and GET variants) will return **401 Unauthorized**.

This is a security measure to prevent unauthorized access to location data via the public GET endpoint when DeviceKey protection is enabled.

**Workaround:** Use the `/v1/GetLocation` POST endpoint instead, which respects the allowed devices list.

## Security Best Practices

1. **DeviceKey Selection:**
   - Use a strong, randomly generated key (256 characters recommended)
   - Store the key securely on the client device
   - Never log or expose the DeviceKey
   - Keep DeviceKey values at 256 characters or fewer

2. **Allowed Devices Management:**
   - Regularly review and update the allowed devices list
   - Remove access for devices that no longer need it
   - Use granular permissions (separate currentLocation and history access)
   - Use DeviceIDs without `:` characters

3. **Error Handling:**
   - Handle 403 Forbidden errors gracefully
   - Prompt user to re-enter DeviceKey if validation fails
   - Don't expose DeviceKey in error messages or logs
   - Expect malformed requests with invalid DeviceIDs, invalid DeviceKeys, or ambiguous history payloads to fail with `400 Bad Request`

4. **Location Validation:**
   - `UpdateLocation` accepts numeric strings and numbers
   - `Timestamp` must be an integer greater than `0`
   - `Latitude` must be within `-90..90`
   - `Longitude` must be within `-180..180`
   - `HorizontalAccuracy` must be within `0..10000`
   - Optional `Speed`, `BatteryLevel`, and `Altitude` values are validated when provided

## Error Codes

- **400 Bad Request** - Invalid input (missing required fields, invalid format)
  - Missing or empty `RequestMiataruDeviceID` in GetLocation or GetLocationHistory
  - DeviceID-style fields containing `:`
  - Invalid DeviceKey type, emptiness, or overlength
  - Ambiguous legacy `GetLocationHistory` string payloads
  - Invalid or out-of-range `UpdateLocation` numeric values
  - Invalid request structure
- **401 Unauthorized** - GetLocationGeoJSON called when DeviceKey is set
- **403 Forbidden** - DeviceKey mismatch or access denied
  - `RequestMiataruDeviceKey` does not match requester DeviceKey in strict GetLocation mode
  - `setDeviceSlogan` called without configured DeviceKey on target device
  - `setDeviceSlogan`, `getDeviceSlogan`, or `getDeviceSecurityStatus` called with invalid DeviceKey
- **500 Internal Server Error** - Server-side error

## Examples

### Complete Workflow

1. **Set DeviceKey (first time):**
```bash
curl -X POST http://localhost:8090/v1/setDeviceKey \
  -H "Content-Type: application/json" \
  -d '{
    "MiataruSetDeviceKey": {
      "DeviceID": "device-123",
      "CurrentDeviceKey": null,
      "NewDeviceKey": "my-secure-key-256-chars..."
    }
  }'
```

2. **Update Location with DeviceKey:**
```bash
curl -X POST http://localhost:8090/v1/UpdateLocation \
  -H "Content-Type: application/json" \
  -d '{
    "MiataruConfig": {
      "EnableLocationHistory": "False",
      "LocationDataRetentionTime": "30"
    },
    "MiataruLocation": [{
      "Device": "device-123",
      "DeviceKey": "my-secure-key-256-chars...",
      "Timestamp": "1376735651302",
      "Longitude": "10.837502",
      "Latitude": "49.828925",
      "HorizontalAccuracy": "50.00"
    }]
  }'
```

3. **Set Allowed Devices:**
```bash
curl -X POST http://localhost:8090/v1/setAllowedDeviceList \
  -H "Content-Type: application/json" \
  -d '{
    "MiataruSetAllowedDeviceList": {
      "DeviceID": "device-123",
      "DeviceKey": "my-secure-key-256-chars...",
      "allowedDevices": [{
        "DeviceID": "friend-device-456",
        "hasCurrentLocationAccess": true,
        "hasHistoryAccess": false
      }]
    }
  }'
```

4. **Read Allowed Devices:**
```bash
curl -X POST http://localhost:8090/v1/getAllowedDeviceList \
  -H "Content-Type: application/json" \
  -d '{
    "MiataruGetAllowedDeviceList": {
      "DeviceID": "device-123",
      "DeviceKey": "my-secure-key-256-chars..."
    }
  }'
```

5. **Get Location (with access control):**
```bash
curl -X POST http://localhost:8090/v1/GetLocation \
  -H "Content-Type: application/json" \
  -d '{
    "MiataruGetLocation": [{"Device": "device-123"}],
    "MiataruConfig": {
      "RequestMiataruDeviceID": "friend-device-456",
      "RequestMiataruDeviceKey": "friend-device-key-if-configured"
    }
  }'
```

Example response entry (optional `Slogan`):

```json
{
  "MiataruLocation": [
    {
      "Device": "device-123",
      "Timestamp": "1376735651302",
      "Longitude": "10.837502",
      "Latitude": "49.828925",
      "HorizontalAccuracy": "50.00",
      "Slogan": "hello miataru"
    }
  ]
}
```

## Migration Checklist

- [ ] Review existing clients and identify which need DeviceKey protection
- [ ] Generate secure DeviceKeys for devices that need protection
- [ ] Update client code to include DeviceKey in UpdateLocation requests
- [ ] Update GetLocation client code to include `RequestMiataruDeviceKey` when requester devices are protected by DeviceKey
- [ ] Update client code to include DeviceKey in DeleteLocation requests
- [ ] Update client code to include DeviceKey in GetVisitorHistory requests
- [ ] Update client code for set/get device slogan authentication (`DeviceKey` and `RequestDeviceID`/`RequestDeviceKey`)
- [ ] Test DeviceKey validation and error handling
- [ ] Set up allowed devices lists for devices that need sharing
- [ ] Add `getAllowedDeviceList` if your client needs to inspect the saved ACL
- [ ] Test access control with allowed devices list
- [ ] Update error handling for 403 Forbidden responses
- [ ] Document DeviceKey storage and management in client app
- [ ] Test backward compatibility with existing clients
