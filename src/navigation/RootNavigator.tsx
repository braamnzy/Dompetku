import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import SplashScreen from '../screens/SplashScreen';
import SchemaHub from '../screens/SchemaHub';
import SchemaDashboard from '../screens/SchemaDashboard';
import { COLORS } from '../theme/colors';

export default function RootNavigator() {
  const [showSplash, setShowSplash] = useState(true);
  const [selectedSchemaId, setSelectedSchemaId] = useState<string | null>(null);

  if (showSplash) {
    return <SplashScreen onFinish={() => {setShowSplash(false)}} />;
  }

  return (
    <View style={styles.container}>
      {selectedSchemaId ? (
        <SchemaDashboard
          schemaId={selectedSchemaId}
          onBack={() => setSelectedSchemaId(null)}
        />
      ) : (
        <SchemaHub onSelectSchema={(id) => setSelectedSchemaId(id)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
});