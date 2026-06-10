import json, urllib.request

d = json.loads(open('/Users/davidmcneill/.expo/state.json').read())
session = d['auth']['sessionSecret']

query = json.dumps({"query": "{ build(buildId: \"424db4a4-5da2-4e86-9bde-6d91f49a97f4\") { id status logs { url } } }"})

req = urllib.request.Request(
    'https://api.expo.dev/graphql',
    data=query.encode(),
    headers={
        'expo-session': session,
        'Content-Type': 'application/json',
        'expo-client-name': 'eas-cli',
        'expo-client-version': '14.0.0'
    }
)
try:
    resp = urllib.request.urlopen(req)
    print(resp.read().decode())
except urllib.error.HTTPError as e:
    print("HTTP", e.code, e.reason)
    print(e.read().decode())
