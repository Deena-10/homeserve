package com.homeserve.user.service;

import com.homeserve.user.client.CatalogClient;
import com.homeserve.user.dto.ProviderAvailabilityRequest;
import com.homeserve.user.dto.ProviderAvailabilitySlotDto;
import com.homeserve.user.dto.ProviderDocumentDto;
import com.homeserve.user.dto.ProviderProfileRequest;
import com.homeserve.user.dto.ProviderProfileResponse;
import com.homeserve.user.dto.ProviderServiceDto;
import com.homeserve.user.dto.ProviderServicesRequest;
import com.homeserve.user.dto.ToggleOnlineRequest;
import com.homeserve.user.entity.DocumentType;
import com.homeserve.user.entity.ProviderAvailability;
import com.homeserve.user.entity.ProviderDocument;
import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.entity.ProviderService;
import com.homeserve.user.entity.ProviderVerificationEvent;
import com.homeserve.user.entity.VerificationStatus;
import com.homeserve.user.exception.ApiException;
import com.homeserve.user.exception.ResourceNotFoundException;
import com.homeserve.user.repository.ProviderAvailabilityRepository;
import com.homeserve.user.repository.ProviderDocumentRepository;
import com.homeserve.user.repository.ProviderProfileRepository;
import com.homeserve.user.repository.ProviderServiceRepository;
import com.homeserve.user.repository.ProviderVerificationEventRepository;
import com.homeserve.user.storage.DocumentStorage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class ProviderOnboardingService {

    private final ProviderProfileRepository providerProfileRepository;
    private final ProviderServiceRepository providerServiceRepository;
    private final ProviderDocumentRepository providerDocumentRepository;
    private final ProviderAvailabilityRepository providerAvailabilityRepository;
    private final ProviderVerificationEventRepository providerVerificationEventRepository;
    private final ProviderVerificationValidator providerVerificationValidator;
    private final UserProfileService userProfileService;
    private final CatalogClient catalogClient;
    private final DocumentStorage documentStorage;
    private final int maxDocuments;
    private final long maxFileBytes;

    public ProviderOnboardingService(
            ProviderProfileRepository providerProfileRepository,
            ProviderServiceRepository providerServiceRepository,
            ProviderDocumentRepository providerDocumentRepository,
            ProviderAvailabilityRepository providerAvailabilityRepository,
            ProviderVerificationEventRepository providerVerificationEventRepository,
            ProviderVerificationValidator providerVerificationValidator,
            UserProfileService userProfileService,
            CatalogClient catalogClient,
            DocumentStorage documentStorage,
            @Value("${app.provider.max-documents:10}") int maxDocuments,
            @Value("${app.provider.max-file-bytes:5242880}") long maxFileBytes) {
        this.providerProfileRepository = providerProfileRepository;
        this.providerServiceRepository = providerServiceRepository;
        this.providerDocumentRepository = providerDocumentRepository;
        this.providerAvailabilityRepository = providerAvailabilityRepository;
        this.providerVerificationEventRepository = providerVerificationEventRepository;
        this.providerVerificationValidator = providerVerificationValidator;
        this.userProfileService = userProfileService;
        this.catalogClient = catalogClient;
        this.documentStorage = documentStorage;
        this.maxDocuments = maxDocuments;
        this.maxFileBytes = maxFileBytes;
    }

    @Transactional(readOnly = true)
    public ProviderProfileResponse getMyProfile(UUID userId) {
        ProviderProfile profile = requireProfile(userId);
        return buildProfileResponse(profile);
    }

    @Transactional
    public ProviderProfileResponse createProfile(Jwt jwt, ProviderProfileRequest request) {
        UUID userId = UserProfileService.parseUserId(jwt);
        if (providerProfileRepository.existsByUserId(userId)) {
            throw new ApiException(HttpStatus.CONFLICT, "PROVIDER_EXISTS", "Provider profile already exists");
        }
        userProfileService.ensureProfileEntity(jwt);
        ProviderProfile profile = new ProviderProfile(
                userId,
                request.displayName(),
                request.bio(),
                request.experienceYears(),
                request.city(),
                request.serviceRadiusKm(),
                request.latitude(),
                request.longitude());
        ProviderProfile saved = providerProfileRepository.saveAndFlush(profile);
        providerVerificationEventRepository.saveAndFlush(new ProviderVerificationEvent(
                saved.getId(), null, VerificationStatus.PENDING, userId, null));
        return buildProfileResponse(saved);
    }

    @Transactional
    public ProviderProfileResponse updateProfile(UUID userId, ProviderProfileRequest request) {
        ProviderProfile profile = requireProfile(userId);
        requireEditableForOnboarding(profile);
        profile.setDisplayName(request.displayName());
        profile.setBio(request.bio());
        profile.setExperienceYears(request.experienceYears());
        profile.setCity(request.city());
        profile.setServiceRadiusKm(request.serviceRadiusKm());
        profile.setLatitude(request.latitude());
        profile.setLongitude(request.longitude());
        return buildProfileResponse(providerProfileRepository.saveAndFlush(profile));
    }

    @Transactional
    public List<ProviderServiceDto> updateServices(UUID userId, ProviderServicesRequest request) {
        ProviderProfile profile = requireProfile(userId);
        requireEditableForOnboarding(profile);
        Set<UUID> seenServiceIds = new HashSet<>();
        Map<UUID, CatalogClient.CatalogServiceItem> verifiedItems = new HashMap<>();
        for (ProviderServicesRequest.ServiceItem item : request.items()) {
            if (!seenServiceIds.add(item.serviceId())) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "DUPLICATE_SERVICE",
                        "Duplicate service ID: " + item.serviceId());
            }
            CatalogClient.CatalogServiceItem resolved = catalogClient.getRequiredActiveService(item.serviceId());
            verifiedItems.put(item.serviceId(), resolved);
        }

        providerServiceRepository.deleteAllByProviderId(profile.getId());
        List<ProviderService> saved = request.items().stream()
                .map(item -> new ProviderService(profile.getId(), item.serviceId(), item.customPrice()))
                .toList();
        return providerServiceRepository.saveAllAndFlush(saved).stream()
                .map(entity -> ProviderServiceDto.from(entity, verifiedItems))
                .toList();
    }

    @Transactional
    public ProviderDocumentDto uploadDocument(UUID userId, DocumentType docType, MultipartFile file) {
        ProviderProfile profile = requireProfile(userId);
        requireEditableForOnboarding(profile);
        if (providerDocumentRepository.countByProviderId(profile.getId()) >= maxDocuments) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "MAX_DOCUMENTS_EXCEEDED",
                    "Maximum of " + maxDocuments + " documents per provider exceeded");
        }
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_FILE", "Uploaded file must not be empty");
        }
        if (file.getSize() > maxFileBytes) {
            throw new ApiException(
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "PAYLOAD_TOO_LARGE",
                    "File exceeds maximum allowed size of 5 MB");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FILE", "Unable to read uploaded file");
        }

        DocumentFileValidator.ValidatedFile validated = DocumentFileValidator.validate(
                bytes, file.getOriginalFilename(), maxFileBytes);
        UUID docId = UUID.randomUUID();
        String objectKey = "providers/" + profile.getId() + "/documents/" + docId + validated.extension();

        documentStorage.upload(objectKey, bytes, validated.contentType());
        try {
            ProviderDocument document = new ProviderDocument(
                    docId,
                    profile.getId(),
                    docType,
                    objectKey,
                    validated.sanitizedOriginalName(),
                    validated.contentType(),
                    bytes.length);
            return ProviderDocumentDto.from(providerDocumentRepository.saveAndFlush(document));
        } catch (RuntimeException ex) {
            try {
                documentStorage.delete(objectKey);
            } catch (RuntimeException ignored) {
                // Best-effort cleanup if DB persistence fails
            }
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public List<ProviderDocumentDto> listMyDocuments(UUID userId) {
        ProviderProfile profile = requireProfile(userId);
        return providerDocumentRepository.findByProviderIdOrderByCreatedAtDesc(profile.getId()).stream()
                .map(ProviderDocumentDto::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public DocumentDownload downloadMyDocument(UUID userId, UUID docId) {
        ProviderProfile profile = requireProfile(userId);
        ProviderDocument doc = providerDocumentRepository.findByIdAndProviderId(docId, profile.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        byte[] bytes = documentStorage.load(doc.getObjectKey());
        return new DocumentDownload(doc.getOriginalName(), doc.getContentType(), bytes);
    }

    @Transactional
    public void deleteDocument(UUID userId, UUID docId) {
        ProviderProfile profile = requireProfile(userId);
        ProviderDocument doc = providerDocumentRepository.findByIdAndProviderId(docId, profile.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        requireEditableForOnboarding(profile);
        providerDocumentRepository.delete(doc);
        providerDocumentRepository.flush();
        documentStorage.delete(doc.getObjectKey());
    }

    @Transactional
    public ProviderProfileResponse resubmitForVerification(UUID userId) {
        ProviderProfile profile = requireProfile(userId);
        if (profile.getVerificationStatus() == VerificationStatus.SUSPENDED) {
            throw new ApiException(HttpStatus.CONFLICT, "PROVIDER_SUSPENDED", "Contact support");
        }
        if (profile.getVerificationStatus() != VerificationStatus.REJECTED) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "INVALID_VERIFICATION_STATE",
                    "Only rejected provider profiles can request review again");
        }
        providerVerificationValidator.validateCompleteForApproval(profile);
        profile.setVerificationStatus(VerificationStatus.PENDING);
        ProviderProfile saved = providerProfileRepository.saveAndFlush(profile);
        providerVerificationEventRepository.saveAndFlush(new ProviderVerificationEvent(
                saved.getId(), VerificationStatus.REJECTED, VerificationStatus.PENDING, userId, null));
        return buildProfileResponse(saved);
    }

    @Transactional
    public List<ProviderAvailabilitySlotDto> updateAvailability(UUID userId, ProviderAvailabilityRequest request) {
        ProviderProfile profile = requireProfile(userId);
        requireEditableForOnboarding(profile);
        Set<Short> seenDays = new HashSet<>();
        for (ProviderAvailabilityRequest.SlotInput slot : request.slots()) {
            if (!seenDays.add(slot.dayOfWeek())) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "DUPLICATE_DAY",
                        "Duplicate availability entry for day " + slot.dayOfWeek());
            }
            if (!slot.endTime().isAfter(slot.startTime())) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "INVALID_TIME_RANGE",
                        "End time must be after start time");
            }
        }

        providerAvailabilityRepository.deleteAllByProviderId(profile.getId());
        List<ProviderAvailability> saved = request.slots().stream()
                .map(slot -> new ProviderAvailability(
                        profile.getId(), slot.dayOfWeek(), slot.startTime(), slot.endTime()))
                .toList();
        return providerAvailabilityRepository.saveAllAndFlush(saved).stream()
                .map(ProviderAvailabilitySlotDto::from)
                .toList();
    }

    @Transactional
    public ProviderProfileResponse toggleOnline(UUID userId, ToggleOnlineRequest request) {
        ProviderProfile profile = requireProfile(userId);
        boolean targetOnline = Boolean.TRUE.equals(request.online());
        if (targetOnline && profile.getVerificationStatus() != VerificationStatus.APPROVED) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PROVIDER_NOT_APPROVED",
                    "Only approved providers can go online");
        }
        profile.setOnline(targetOnline);
        return buildProfileResponse(providerProfileRepository.saveAndFlush(profile));
    }

    private void requireEditableForOnboarding(ProviderProfile profile) {
        if (profile.getVerificationStatus() == VerificationStatus.APPROVED) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "PROFILE_LOCKED",
                    "Approved provider profiles and documents cannot be modified");
        }
        if (profile.getVerificationStatus() == VerificationStatus.SUSPENDED) {
            throw new ApiException(HttpStatus.CONFLICT, "PROVIDER_SUSPENDED", "Contact support");
        }
    }

    private ProviderProfile requireProfile(UUID userId) {
        return providerProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Provider profile not found"));
    }

    private ProviderProfileResponse buildProfileResponse(ProviderProfile profile) {
        UUID providerId = profile.getId();
        List<ProviderServiceDto> services = ProviderServiceDto.enrich(
                providerServiceRepository.findByProviderId(providerId), catalogClient);
        List<ProviderDocumentDto> documents = providerDocumentRepository
                .findByProviderIdOrderByCreatedAtDesc(providerId).stream()
                .map(ProviderDocumentDto::from)
                .toList();
        List<ProviderAvailabilitySlotDto> availability = providerAvailabilityRepository
                .findByProviderIdOrderByDayOfWeekAsc(providerId).stream()
                .map(ProviderAvailabilitySlotDto::from)
                .toList();
        String latestRejectionRemarks = providerVerificationEventRepository
                .findFirstByProviderIdAndToStatusOrderByCreatedAtDesc(providerId, VerificationStatus.REJECTED)
                .map(ProviderVerificationEvent::getRemarks)
                .orElse(profile.getVerificationStatus() == VerificationStatus.REJECTED
                        ? profile.getReviewRemarks()
                        : null);
        return ProviderProfileResponse.from(profile, latestRejectionRemarks, services, documents, availability);
    }

    public record DocumentDownload(String filename, String contentType, byte[] bytes) {
    }
}
