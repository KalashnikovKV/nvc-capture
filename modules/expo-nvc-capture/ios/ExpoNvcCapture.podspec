Pod::Spec.new do |s|
  s.name           = 'ExpoNvcCapture'
  s.version        = '1.0.0'
  s.summary        = 'ARKit capture of video, camera poses and LiDAR depth for NVC Capture'
  s.description    = 'Records a take of a spot (video.mp4, poses.json, metadata.json, depth/) with ARKit.'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = {
    :ios => '16.4'
  }
  s.frameworks = 'ARKit', 'AVFoundation'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
