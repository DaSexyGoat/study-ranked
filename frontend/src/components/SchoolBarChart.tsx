import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  withSequence,
  Easing,
  FadeIn,
  FadeInUp,
} from 'react-native-reanimated';

interface SchoolData {
  school_id: string;
  name: string;
  colors: {
    primary: string;
    secondary: string;
  };
  logo: string;
  monthly_study_seconds: number;
  monthly_study_hours: number;
  active_students_count: number;
  member_count: number;
}

interface SchoolBarChartProps {
  schools: SchoolData[];
  onSchoolPress: (school: SchoolData) => void;
  updatedSchoolIds?: string[]; // IDs of schools that just got updated
}

// Helper function to format hours
const formatHours = (hours: number) => {
  if (hours >= 1) {
    return `${hours.toFixed(1)}h`;
  }
  const minutes = Math.round(hours * 60);
  return `${minutes}m`;
};

// Helper function for rank badge colors
const getRankBadgeColor = (index: number) => {
  switch (index) {
    case 0: return '#FFD700'; // Gold
    case 1: return '#C0C0C0'; // Silver
    case 2: return '#CD7F32'; // Bronze
    default: return '#6b7280';
  }
};

// Animated Bar Component
const AnimatedBar: React.FC<{
  school: SchoolData;
  barHeight: number;
  isTopThree: boolean;
  index: number;
  onPress: () => void;
  isUpdated: boolean;
}> = ({ school, barHeight, isTopThree, index, onPress, isUpdated }) => {
  const heightAnim = useSharedValue(0);
  const glowOpacity = useSharedValue(0);
  const [hasAnimated, setHasAnimated] = useState(false);

  useEffect(() => {
    // Initial grow animation
    if (!hasAnimated) {
      heightAnim.value = withDelay(
        index * 80, // Stagger each bar
        withTiming(barHeight, {
          duration: 800,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1.0), // Videogame feel
        })
      );
      setHasAnimated(true);
    } else {
      // Smooth update animation
      heightAnim.value = withTiming(barHeight, {
        duration: 600,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [barHeight]);

  useEffect(() => {
    // Glow pulse when bar is updated
    if (isUpdated && hasAnimated) {
      glowOpacity.value = withSequence(
        withTiming(1, { duration: 300 }),
        withTiming(0.3, { duration: 600 }),
        withTiming(0, { duration: 300 })
      );
    }
  }, [isUpdated]);

  const barAnimatedStyle = useAnimatedStyle(() => ({
    height: heightAnim.value,
  }));

  const glowAnimatedStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  return (
    <Animated.View 
      entering={FadeInUp.delay(index * 80).duration(400)}
    >
      <View 
        style={[
          styles.bar,
          barAnimatedStyle,
          { backgroundColor: school.colors.primary }
        ]}
      >
        {/* Glow overlay for updated bars */}
        {isUpdated && (
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              styles.glowOverlay,
              glowAnimatedStyle,
              { backgroundColor: school.colors.primary },
            ]}
          />
        )}

        {/* Ranking Badge */}
        {isTopThree && (
          <View style={[styles.rankBadge, { backgroundColor: getRankBadgeColor(index) }]}>
            <Text style={styles.rankBadgeText}>#{index + 1}</Text>
          </View>
        )}
        
        {/* Study Hours */}
        <View style={styles.barContent}>
          <Text style={[styles.barHours, isTopThree && styles.topBarHours]}>
            {formatHours(school.monthly_study_hours)}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
};

export const SchoolBarChart: React.FC<SchoolBarChartProps> = ({ 
  schools, 
  onSchoolPress,
  updatedSchoolIds = [] 
}) => {
  if (schools.length === 0) {
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyText}>No school data available</Text>
      </View>
    );
  }

  // Find the maximum study hours for relative scaling
  const maxHours = Math.max(...schools.map(s => s.monthly_study_hours), 1);

  // Top 3 schools are prominently displayed
  const topSchools = schools.slice(0, 3);
  const otherSchools = schools.slice(3);

  const formatHours = (hours: number) => {
    if (hours >= 1) {
      return `${hours.toFixed(1)}h`;
    }
    const minutes = Math.round(hours * 60);
    return `${minutes}m`;
  };

  const renderBar = (school: SchoolData, index: number, isTopThree: boolean = false) => {
    const heightPercentage = (school.monthly_study_hours / maxHours) * 100;
    const barHeight = isTopThree ? Math.max(heightPercentage * 2.5, 30) : Math.max(heightPercentage * 2, 25);
    const maxBarHeight = 250; // Fixed maximum height for container
    const isUpdated = updatedSchoolIds.includes(school.school_id);
    
    return (
      <TouchableOpacity 
        key={school.school_id} 
        style={[
          styles.barContainer,
          isTopThree ? styles.topBarContainer : styles.regularBarContainer
        ]}
        onPress={() => onSchoolPress(school)}
        activeOpacity={0.7}
      >
        {/* Fixed height container with bars aligned to bottom */}
        <View style={[styles.barWrapper, { height: maxBarHeight }]}>
          <AnimatedBar
            school={school}
            barHeight={barHeight}
            isTopThree={isTopThree}
            index={index}
            onPress={() => onSchoolPress(school)}
            isUpdated={isUpdated}
          />
        </View>
        
        {/* School Crest/Logo (PNG Image on top of bar) */}
        <Animated.View 
          entering={FadeIn.delay(index * 80 + 200).duration(400)}
          style={styles.logoContainer}
        >
          <Image
            source={{ uri: school.logo }}
            style={[styles.logoImage, isTopThree && styles.topLogoImage]}
            resizeMode="contain"
          />
        </Animated.View>
        
        {/* School Name */}
        <Animated.Text
          entering={FadeInUp.delay(index * 80 + 300).duration(400)}
          style={[styles.schoolName, isTopThree && styles.topSchoolName]} 
          numberOfLines={2}
        >
          {school.name}
        </Animated.Text>
        
        {/* Active Students Count */}
        <Animated.View 
          entering={FadeInUp.delay(index * 80 + 400).duration(400)}
          style={styles.activeContainer}
        >
          <View style={[styles.activeDot, school.active_students_count > 0 && styles.activeDotGreen]} />
          <Text style={[styles.activeCount, isTopThree && styles.topActiveCount]}>
            {school.active_students_count} studying
          </Text>
        </Animated.View>
      </TouchableOpacity>
    );
  };

  const getRankBadgeColor = (index: number) => {
    switch (index) {
      case 0: return '#FFD700'; // Gold
      case 1: return '#C0C0C0'; // Silver
      case 2: return '#CD7F32'; // Bronze
      default: return '#6b7280';
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>Ontario Universities - Monthly Rankings</Text>
      <Text style={styles.subtitle}>Scroll right to see more schools</Text>
      
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        style={styles.scrollView}
      >
        {/* Top 3 Schools - Prominently Featured */}
        {topSchools.map((school, index) => renderBar(school, index, true))}
        
        {/* Other Schools - Smaller */}
        {otherSchools.map((school, index) => renderBar(school, index + 3, false))}
      </ScrollView>
    </View>
  );
};

const getRankBadgeColor = (index: number) => {
  switch (index) {
    case 0: return '#FFD700'; // Gold
    case 1: return '#C0C0C0'; // Silver
    case 2: return '#CD7F32'; // Bronze
    default: return '#6b7280';
  }
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    paddingHorizontal: 20,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    color: '#9ca3af',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  scrollView: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignItems: 'flex-end',
  },
  barContainer: {
    alignItems: 'center',
    marginHorizontal: 6,
  },
  topBarContainer: {
    width: 110,
  },
  regularBarContainer: {
    width: 85,
  },
  barWrapper: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  bar: {
    width: '100%',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    position: 'relative',
    overflow: 'hidden',
  },
  glowOverlay: {
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 15,
    elevation: 8,
  },
  rankBadge: {
    position: 'absolute',
    top: 8,
    left: '50%',
    transform: [{ translateX: -18 }],
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  rankBadgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  barContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  barHours: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
  },
  topBarHours: {
    fontSize: 18,
  },
  logoContainer: {
    marginTop: 8,
    marginBottom: 4,
  },
  logoImage: {
    width: 40,
    height: 40,
  },
  topLogoImage: {
    width: 60,
    height: 60,
  },
  logo: {
    fontSize: 28,
  },
  topLogo: {
    fontSize: 40,
  },
  schoolName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#e5e7eb',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 14,
  },
  topSchoolName: {
    fontSize: 13,
    lineHeight: 16,
  },
  activeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#6b7280',
    marginRight: 4,
  },
  activeDotGreen: {
    backgroundColor: '#10b981',
  },
  activeCount: {
    fontSize: 9,
    color: '#d1d5db',
  },
  topActiveCount: {
    fontSize: 10,
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: '#9ca3af',
    fontSize: 14,
  },
});
