import { jest } from '@jest/globals';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const mongoose = require('mongoose');
const CommunityPost = require('../../api/src/models/CommunityPost.js');
const gamification = require('../../api/src/utils/gamification.js');
const CommunityService = require('../../api/src/services/community.service.js');

describe('Community Service Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should award community_post points when an authenticated user creates a post', async () => {
    const userId = new mongoose.Types.ObjectId();
    const createSpy = jest.spyOn(CommunityPost, 'create').mockResolvedValue({ title: 'Test Post', author: userId });
    const awardSpy = jest.spyOn(gamification, 'awardPoints').mockResolvedValue(5);

    const post = await CommunityService.createPost(userId, {
      title: 'Accessible cafe review',
      description: 'A wheelchair-accessible location with ramps and accessible restrooms.',
      place: null,
      postType: 'Text',
      images: []
    }, []);

    expect(createSpy).toHaveBeenCalled();
    expect(awardSpy).toHaveBeenCalledWith(userId, 'community_post');
    expect(post.title).toBe('Test Post');
  });

  it('should not award points when an anonymous post is created', async () => {
    const createSpy = jest.spyOn(CommunityPost, 'create').mockResolvedValue({ title: 'Anon Post' });
    const awardSpy = jest.spyOn(gamification, 'awardPoints').mockResolvedValue(0);

    const post = await CommunityService.createPost(undefined, {
      title: 'Anonymous accessible location update',
      description: 'Shared information about an accessible parking area and ramp access.',
      postType: 'Text',
      images: []
    }, []);

    expect(createSpy).toHaveBeenCalled();
    expect(awardSpy).not.toHaveBeenCalled();
    expect(post.title).toBe('Anon Post');
  });
});
