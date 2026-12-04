import React from 'react';
import { Image } from 'react-native';
import { ROUTE_WALK_GLYPH_URI } from './routeWalkGlyphAsset';

const source = { uri: ROUTE_WALK_GLYPH_URI };

export default function RouteWalkGlyph({ size, color }: { size: number; color: string }) {
    return (
        <Image
            testID="route-walk-glyph"
            source={source}
            resizeMode="contain"
            fadeDuration={0}
            accessible={false}
            importantForAccessibility="no"
            style={{ width: size, height: size, tintColor: color }}
        />
    );
}
