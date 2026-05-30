import {AppRegistry} from 'react-native';
import App from './App';
import {name as appName} from './app.json';

console.log('BUNDLE_VERSION_99999');

AppRegistry.registerComponent(appName, () => App);

