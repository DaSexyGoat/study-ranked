import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface TopContributor {
  user_id: string;
  name: string;
  picture?: string;
  period_study_time: number;
}

interface SchoolWithContributors {
  school: {
    school_id: string;
    name: string;
    logo: string;
    colors: {
      primary: string;
      secondary: string;
    };
    monthly_study_hours: number;
    active_students_count: number;
  };
  top_contributors: TopContributor[];
}

interface SchoolContributorsListProps {
  data: SchoolWithContributors[];
}

export const SchoolContributorsList: React.FC<SchoolContributorsListProps> = ({ data }) => {
  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hrs > 0) {
      return `${hrs}h ${mins}m`;
    }
    return `${mins}m`;
  };

  return (
    <View style={styles.container}>
      {data.map((item, index) => (
        <View key={item.school.school_id} style={styles.schoolSection}>
          {/* School Header */}
          <View style={styles.schoolHeader}>
            <View style={styles.schoolRank}>
              <Text style={styles.rankNumber}>#{index + 1}</Text>
            </View>
            <Text style={styles.schoolLogo}>{item.school.logo}</Text>
            <View style={styles.schoolInfo}>
              <Text style={styles.schoolName}>{item.school.name}</Text>
              <Text style={styles.schoolStats}>
                {Math.round(item.school.monthly_study_hours)}h this month • {item.school.active_students_count} studying now
              </Text>
            </View>
            <View 
              style={[styles.schoolBar, { backgroundColor: item.school.colors.primary }]} 
            />
          </View>

          {/* Top Contributors */}
          <View style={styles.contributorsContainer}>
            {item.top_contributors.length > 0 ? (
              item.top_contributors.map((contributor, contribIndex) => (
                <View key={contributor.user_id} style={styles.contributorRow}>
                  <View style={styles.contributorLeft}>
                    <Text style={styles.contributorRank}>#{contribIndex + 1}</Text>
                    {contributor.picture ? (
                      <Image 
                        source={{ uri: contributor.picture }} 
                        style={styles.contributorAvatar}
                      />
                    ) : (
                      <View style={styles.contributorAvatarPlaceholder}>
                        <Ionicons name="person" size={14} color="#6b7280" />
                      </View>
                    )}
                    <Text style={styles.contributorName} numberOfLines={1}>
                      {contributor.name}
                    </Text>
                  </View>
                  <Text style={[styles.contributorTime, { color: item.school.colors.primary }]}>
                    {formatTime(contributor.period_study_time)}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={styles.noContributors}>No data yet</Text>
            )}
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  schoolSection: {
    marginBottom: 24,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    overflow: 'hidden',
  },
  schoolHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2d2d2d',
    position: 'relative',
  },
  schoolRank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2d2d2d',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  rankNumber: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#9ca3af',
  },
  schoolLogo: {
    fontSize: 24,
    marginRight: 10,
  },
  schoolInfo: {
    flex: 1,
  },
  schoolName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 2,
  },
  schoolStats: {
    fontSize: 11,
    color: '#9ca3af',
  },
  schoolBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  contributorsContainer: {
    padding: 12,
  },
  contributorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 8,
    marginBottom: 4,
    backgroundColor: '#0d0d0d',
    borderRadius: 8,
  },
  contributorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  contributorRank: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6b7280',
    width: 24,
  },
  contributorAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 10,
  },
  contributorAvatarPlaceholder: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#2d2d2d',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  contributorName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#e5e7eb',
    flex: 1,
  },
  contributorTime: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  noContributors: {
    textAlign: 'center',
    color: '#6b7280',
    fontSize: 12,
    paddingVertical: 8,
  },
});
