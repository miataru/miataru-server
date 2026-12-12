var expect = require('chai').expect;
var request = require('supertest');
var promisify = require('node:util').promisify;
var app = require('../../server');
var calls = require('../testFiles/calls');
var db = require('../../lib/db');
var kb = require('../../lib/utils/keyBuilder');
var deviceKeyUtils = require('../../lib/utils/deviceKey');
var configuration = require('../../lib/configuration');

describe('DeviceKey Integration Tests', function() {
    var TEST_DEVICE = 'test-device-key-' + Date.now();
    var TEST_DEVICE_KEY = 'test-device-key-123';
    var KEY_SUFFIX = 'key';

    beforeEach(function(done) {
        // Clean up test data
        var key = kb.build(TEST_DEVICE, KEY_SUFFIX);
        db.del(key, function() {
            done();
        });
    });

    afterEach(function(done) {
        // Clean up test data
        var key = kb.build(TEST_DEVICE, KEY_SUFFIX);
        db.del(key, function() {
            done();
        });
    });

    describe('setDeviceKey endpoint', function() {
        it('should set device key for first time (no CurrentDeviceKey)', function(done) {
            var setKeyRequest = {
                MiataruSetDeviceKey: {
                    DeviceID: TEST_DEVICE,
                    CurrentDeviceKey: null,
                    NewDeviceKey: TEST_DEVICE_KEY
                }
            };

            request(app)
                .post('/v1/setDeviceKey')
                .send(setKeyRequest)
                .expect(200)
                .expect(function(res) {
                    expect(res.body.MiataruResponse).to.equal('ACK');
                })
                .end(function(err) {
                    if (err) return done(err);

                    // Verify key was set
                    deviceKeyUtils.getDeviceKey(TEST_DEVICE, function(error, key) {
                        expect(error).to.be.null;
                        expect(key).to.equal(TEST_DEVICE_KEY);
                        done();
                    });
                });
        });

        it('should change existing device key with valid CurrentDeviceKey', function(done) {
            var newKey = 'new-device-key-456';
            
            // First set initial key
            deviceKeyUtils.setDeviceKey(TEST_DEVICE, TEST_DEVICE_KEY, function(error) {
                if (error) return done(error);

                var changeKeyRequest = {
                    MiataruSetDeviceKey: {
                        DeviceID: TEST_DEVICE,
                        CurrentDeviceKey: TEST_DEVICE_KEY,
                        NewDeviceKey: newKey
                    }
                };

                request(app)
                    .post('/v1/setDeviceKey')
                    .send(changeKeyRequest)
                    .expect(200)
                    .expect(function(res) {
                        expect(res.body.MiataruResponse).to.equal('ACK');
                    })
                    .end(function(err) {
                        if (err) return done(err);

                        // Verify key was changed
                        deviceKeyUtils.getDeviceKey(TEST_DEVICE, function(error2, key) {
                            expect(error2).to.be.null;
                            expect(key).to.equal(newKey);
                            done();
                        });
                    });
            });
        });

        it('should return 403 when CurrentDeviceKey does not match', function(done) {
            // First set initial key
            deviceKeyUtils.setDeviceKey(TEST_DEVICE, TEST_DEVICE_KEY, function(error) {
                if (error) return done(error);

                var changeKeyRequest = {
                    MiataruSetDeviceKey: {
                        DeviceID: TEST_DEVICE,
                        CurrentDeviceKey: 'wrong-key',
                        NewDeviceKey: 'new-key'
                    }
                };

                request(app)
                    .post('/v1/setDeviceKey')
                    .send(changeKeyRequest)
                    .expect(403)
                    .expect(function(res) {
                        expect(res.body.error).to.include('CurrentDeviceKey does not match');
                    })
                    .end(done);
            });
        });

        it('should return 400 when DeviceID contains a colon', function(done) {
            request(app)
                .post('/v1/setDeviceKey')
                .send({
                    MiataruSetDeviceKey: {
                        DeviceID: 'test:device',
                        NewDeviceKey: TEST_DEVICE_KEY
                    }
                })
                .expect(400)
                .expect(function(res) {
                    expect(res.body.error).to.include('DeviceID must not contain ":"');
                })
                .end(done);
        });
    });

    describe('DeviceKey enrollment blocklist', function() {
        var blockedIds = ['webclient', 'WEBCLIENT', 'BF0160F5-4138-402C-A5F0-DEB1AA1F4216'];
        var getDeviceKey = promisify(deviceKeyUtils.getDeviceKey);
        var setDeviceKey = promisify(deviceKeyUtils.setDeviceKey);

        ['/v1/setDeviceKey', '/setDeviceKey'].forEach(function(route) {
            blockedIds.forEach(function(deviceId) {
                it('should reject initial setup on ' + route + ' for ' + deviceId, async function() {
                    await request(app)
                        .post(route)
                        .send({ MiataruSetDeviceKey: { DeviceID: deviceId, NewDeviceKey: TEST_DEVICE_KEY } })
                        .expect(403)
                        .expect(function(res) {
                            expect(res.body.error).to.include('Initial DeviceKey setup is blocked');
                        });

                    expect(await getDeviceKey(deviceId)).to.be.null;
                });
            });
        });

        it('should require the current key to rotate an existing key on a listed ID', async function() {
            var originalBlocklist = configuration.deviceKeyEnrollmentBlockedIds;
            configuration.deviceKeyEnrollmentBlockedIds = originalBlocklist.concat(TEST_DEVICE);
            try {
                await setDeviceKey(TEST_DEVICE, TEST_DEVICE_KEY);
                var changeKey = { DeviceID: TEST_DEVICE, CurrentDeviceKey: 'wrong-key', NewDeviceKey: 'replacement-key' };

                await request(app).post('/v1/setDeviceKey').send({ MiataruSetDeviceKey: changeKey }).expect(403);
                expect(await getDeviceKey(TEST_DEVICE)).to.equal(TEST_DEVICE_KEY);

                changeKey.CurrentDeviceKey = TEST_DEVICE_KEY;
                await request(app).post('/v1/setDeviceKey').send({ MiataruSetDeviceKey: changeKey }).expect(200);
                expect(await getDeviceKey(TEST_DEVICE)).to.equal(changeKey.NewDeviceKey);
            } finally {
                configuration.deviceKeyEnrollmentBlockedIds = originalBlocklist;
            }
        });

        it('should accept location and history requests from listed IDs without keys', async function() {
            var targetDeviceId = TEST_DEVICE + '-blocklist-read-target';
            await request(app)
                .post('/v1/UpdateLocation')
                .send(calls.locationUpdateCall({ locations: calls.location({ device: targetDeviceId }) }))
                .expect(200);

            for (var deviceId of blockedIds) {
                var location = await request(app)
                    .post('/v1/GetLocation')
                    .send(calls.getLocationCall(targetDeviceId, deviceId))
                    .expect(200);
                expect(location.body.MiataruLocation[0]).to.have.property('Device', targetDeviceId);

                var history = await request(app)
                    .post('/v1/GetLocationHistory')
                    .send(calls.getLocationHistoryCall(targetDeviceId, '25', deviceId))
                    .expect(200);
                expect(history.body.MiataruLocation[0]).to.have.property('Device', targetDeviceId);
            }
        });
    });

    describe('updateLocation with DeviceKey', function() {
        it('should accept updateLocation without DeviceKey when no key is set (backward compatible)', function(done) {
            var updateData = calls.locationUpdateCall({
                locations: calls.location({ device: TEST_DEVICE })
            });

            request(app)
                .post('/v1/UpdateLocation')
                .send(updateData)
                .expect(200)
                .expect(function(res) {
                    expect(res.body.MiataruResponse).to.equal('ACK');
                })
                .end(done);
        });

        it('should accept updateLocation with valid DeviceKey', function(done) {
            // Set device key first
            deviceKeyUtils.setDeviceKey(TEST_DEVICE, TEST_DEVICE_KEY, function(error) {
                if (error) return done(error);

                var updateData = calls.locationUpdateCall({
                    locations: {
                        Device: TEST_DEVICE,
                        Timestamp: Date.now().toString(),
                        Longitude: '10.0',
                        Latitude: '50.0',
                        HorizontalAccuracy: '5.0',
                        DeviceKey: TEST_DEVICE_KEY
                    }
                });

                request(app)
                    .post('/v1/UpdateLocation')
                    .send(updateData)
                    .expect(200)
                    .expect(function(res) {
                        expect(res.body.MiataruResponse).to.equal('ACK');
                    })
                    .end(done);
            });
        });

        it('should return 403 when DeviceKey does not match', function(done) {
            // Set device key first
            deviceKeyUtils.setDeviceKey(TEST_DEVICE, TEST_DEVICE_KEY, function(error) {
                if (error) return done(error);

                var updateData = calls.locationUpdateCall({
                    locations: {
                        Device: TEST_DEVICE,
                        Timestamp: Date.now().toString(),
                        Longitude: '10.0',
                        Latitude: '50.0',
                        HorizontalAccuracy: '5.0',
                        DeviceKey: 'wrong-key'
                    }
                });

                request(app)
                    .post('/v1/UpdateLocation')
                    .send(updateData)
                    .expect(403)
                    .expect(function(res) {
                        expect(res.body.error).to.include('DeviceKey');
                    })
                    .end(done);
            });
        });

        it('should return 403 when DeviceKey is missing but required', function(done) {
            // Set device key first
            deviceKeyUtils.setDeviceKey(TEST_DEVICE, TEST_DEVICE_KEY, function(error) {
                if (error) return done(error);

                var updateData = calls.locationUpdateCall({
                    locations: calls.location({ device: TEST_DEVICE })
                    // DeviceKey is missing
                });

                request(app)
                    .post('/v1/UpdateLocation')
                    .send(updateData)
                    .expect(403)
                    .expect(function(res) {
                        expect(res.body.error).to.include('DeviceKey is required');
                    })
                    .end(done);
            });
        });
    });

    describe('getVisitorHistory with DeviceKey', function() {
        it('should accept getVisitorHistory without DeviceKey when no key is set (backward compatible)', function(done) {
            var getVisitorRequest = {
                MiataruGetVisitorHistory: {
                    Device: TEST_DEVICE,
                    Amount: '10'
                }
            };

            request(app)
                .post('/v1/GetVisitorHistory')
                .send(getVisitorRequest)
                .expect(200)
                .end(done);
        });

        it('should accept getVisitorHistory with valid DeviceKey', function(done) {
            // Set device key first
            deviceKeyUtils.setDeviceKey(TEST_DEVICE, TEST_DEVICE_KEY, function(error) {
                if (error) return done(error);

                var getVisitorRequest = {
                    MiataruGetVisitorHistory: {
                        Device: TEST_DEVICE,
                        Amount: '10',
                        DeviceKey: TEST_DEVICE_KEY
                    }
                };

                request(app)
                    .post('/v1/GetVisitorHistory')
                    .send(getVisitorRequest)
                    .expect(200)
                    .end(done);
            });
        });

        it('should return 403 when DeviceKey does not match', function(done) {
            // Set device key first
            deviceKeyUtils.setDeviceKey(TEST_DEVICE, TEST_DEVICE_KEY, function(error) {
                if (error) return done(error);

                var getVisitorRequest = {
                    MiataruGetVisitorHistory: {
                        Device: TEST_DEVICE,
                        Amount: '10',
                        DeviceKey: 'wrong-key'
                    }
                };

                request(app)
                    .post('/v1/GetVisitorHistory')
                    .send(getVisitorRequest)
                    .expect(403)
                    .expect(function(res) {
                        expect(res.body.error).to.include('DeviceKey');
                    })
                    .end(done);
            });
        });

        it('should return 403 when DeviceKey is missing but required', function(done) {
            // Set device key first
            deviceKeyUtils.setDeviceKey(TEST_DEVICE, TEST_DEVICE_KEY, function(error) {
                if (error) return done(error);

                var getVisitorRequest = {
                    MiataruGetVisitorHistory: {
                        Device: TEST_DEVICE,
                        Amount: '10'
                        // DeviceKey is missing
                    }
                };

                request(app)
                    .post('/v1/GetVisitorHistory')
                    .send(getVisitorRequest)
                    .expect(403)
                    .expect(function(res) {
                        expect(res.body.error).to.include('DeviceKey is required');
                    })
                    .end(done);
            });
        });
    });
});
