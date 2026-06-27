import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppThemeColors, useAppTheme } from '@/constants/app-theme';
import { API_BASE_URL } from '@/constants/api';
import { useConfirmDialog } from '@/components/confirm-dialog';
import { KeyboardAwareScrollView } from '@/components/keyboard-aware-scroll-view';
import { useSession } from '@/context/session';

type VehicleType = {
  label: string;
  value: string | number;
};

type VehicleDocument = {
  file: File;
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
  title: string;
  issueDate: string;
  expiryDate: string;
};

const steps = ['Information', 'Documents', 'Review'];
const allowedDocumentTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];

export default function VehicleEntryScreen() {
  const colors = useAppTheme();
  const styles = createStyles(colors);
  const { sessionToken, user } = useSession();
  const { ConfirmDialog, confirmAction } = useConfirmDialog();
  const [currentStep, setCurrentStep] = useState(0);
  const [vehicleTypes, setVehicleTypes] = useState<VehicleType[]>([]);
  const [isLoadingTypes, setIsLoadingTypes] = useState(true);
  const [isTypeListOpen, setIsTypeListOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [vehicleTypeId, setVehicleTypeId] = useState<string | number>('');
  const [vehicleName, setVehicleName] = useState('');
  const [engineCc, setEngineCc] = useState('');
  const [registrationNo, setRegistrationNo] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [documents, setDocuments] = useState<VehicleDocument[]>([]);

  useEffect(() => {
    if (!user || !sessionToken) {
      router.replace('/');
    }
  }, [sessionToken, user]);

  const loadVehicleTypes = useCallback(async () => {
    setIsLoadingTypes(true);
    setErrorMessage('');

    try {
      const response = await fetch(`${API_BASE_URL}/api/vehicle-types`, {
        headers: {
          'x-session-token': sessionToken,
        },
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        setErrorMessage(data.message || 'Could not load vehicle types.');
        return;
      }

      setVehicleTypes(data.types || []);
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error);

      setErrorMessage(`Could not connect to the vehicle type server. ${details}`);
    } finally {
      setIsLoadingTypes(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    if (!sessionToken) {
      return;
    }

    const timer = setTimeout(() => {
      loadVehicleTypes();

    }, 0);

    return () => clearTimeout(timer);
  }, [loadVehicleTypes, sessionToken]);

  const selectedVehicleType = useMemo(
    () => vehicleTypes.find((type) => String(type.value) === String(vehicleTypeId)),
    [vehicleTypeId, vehicleTypes]
  );
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === steps.length - 1;
  const infoCharacterCount = additionalInfo.length;
  const isInformationValid =
    Boolean(vehicleTypeId) &&
    vehicleName.trim().length > 0 &&
    engineCc.trim().length > 0 &&
    registrationNo.trim().length > 0 &&
    infoCharacterCount <= 1000;
  const areDocumentsValid = documents.every((document) => document.title.trim().length > 0);
  const canGoNext =
    (currentStep === 0 && isInformationValid) ||
    (currentStep === 1 && areDocumentsValid) ||
    currentStep === 2;

  async function pickDocuments() {
    setErrorMessage('');

    const result = await File.pickFileAsync({
      multipleFiles: true,
      mimeTypes: allowedDocumentTypes,
    });

    if (result.canceled) {
      return;
    }

    setDocuments((currentDocuments) => [
      ...currentDocuments,
      ...result.result.map((file) => ({
        file,
        uri: file.uri,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        title: getDefaultDocumentTitle(file.name),
        issueDate: '',
        expiryDate: '',
      })),
    ]);
  }

  function updateDocument(index: number, updates: Partial<VehicleDocument>) {
    setDocuments((currentDocuments) =>
      currentDocuments.map((document, documentIndex) =>
        documentIndex === index ? { ...document, ...updates } : document
      )
    );
  }

  function removeDocument(index: number) {
    setDocuments((currentDocuments) =>
      currentDocuments.filter((document, documentIndex) => documentIndex !== index)
    );
  }

  async function submitVehicleRequest() {
    setErrorMessage('');

    try {
      const encodedDocuments = await Promise.all(
        documents.map(async (document) => ({
          filename: document.name,
          mimeType: document.mimeType,
          title: document.title.trim(),
          issueDate: document.issueDate.trim() || null,
          expiryDate: document.expiryDate.trim() || null,
          contentBase64: await document.file.base64(),
        }))
      );

      const response = await fetch(`${API_BASE_URL}/api/vehicle-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-session-token': sessionToken,
        },
        body: JSON.stringify({
          vehicleInfo: {
            vehicleTypeId,
            vehicleName: vehicleName.trim(),
            engineCc: engineCc.trim(),
            registrationNo: registrationNo.trim(),
            additionalInfo: additionalInfo.trim(),
          },
          documents: encodedDocuments,
        }),
      });
      const responseText = await response.text();
      const data = parseJsonResponse(responseText);

      if (!response.ok || !data.success) {
        setErrorMessage(data.message || responseText || 'Could not save vehicle request.');
        return;
      }

      router.replace({
        pathname: '/vehicles',
        params: {
          successMessage: 'Vehicle request submitted successfully.',
        },
      });
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error);

      setErrorMessage(`Could not connect to the vehicle request server. ${details}`);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Add Vehicle</Text>
          <Text style={styles.stepText}>
            Step {currentStep + 1} of {steps.length}
          </Text>
        </View>

        <View style={styles.stepper}>
          {steps.map((step, index) => (
            <View key={step} style={styles.stepItem}>
              <View style={[styles.stepDot, index <= currentStep && styles.stepDotActive]}>
                <Text style={[styles.stepDotText, index <= currentStep && styles.stepDotTextActive]}>
                  {index + 1}
                </Text>
              </View>
              <Text style={[styles.stepLabel, index === currentStep && styles.stepLabelActive]}>
                {step}
              </Text>
            </View>
          ))}
        </View>

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

        <KeyboardAwareScrollView
          keyboardVerticalOffset={18}
          style={styles.panel}
          contentContainerStyle={styles.panelContent}>
          {currentStep === 0 ? (
            <>
              <View style={styles.twoColumnRow}>
                <View style={styles.columnField}>
                  <Text style={styles.label}>Vehicle Type <Text style={styles.required}>*</Text></Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setIsTypeListOpen((value) => !value)}
                    style={({ pressed }) => [styles.selectButton, pressed && styles.pressed]}>
                    <Text style={[styles.selectText, !selectedVehicleType && styles.placeholderText]}>
                      {isLoadingTypes
                        ? 'Loading...'
                        : selectedVehicleType?.label || 'Select type'}
                    </Text>
                  </Pressable>
                  {isTypeListOpen ? (
                    <View style={styles.optionList}>
                      {isLoadingTypes ? <ActivityIndicator color={colors.primary} /> : null}
                      {!isLoadingTypes && vehicleTypes.map((type) => (
                        <Pressable
                          accessibilityRole="button"
                          key={String(type.value)}
                          onPress={() => {
                            setVehicleTypeId(type.value);
                            setIsTypeListOpen(false);
                          }}
                          style={({ pressed }) => [styles.optionRow, pressed && styles.pressed]}>
                          <Text style={styles.optionText}>{type.label}</Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>

                <View style={styles.columnField}>
                  <Text style={styles.label}>Vehicle Name <Text style={styles.required}>*</Text></Text>
                  <TextInput
                    onChangeText={setVehicleName}
                    placeholder="Enter name"
                    placeholderTextColor={colors.placeholder}
                    style={styles.input}
                    value={vehicleName}
                  />
                </View>
              </View>

              <View style={styles.twoColumnRow}>
                <View style={styles.columnField}>
                  <Text style={styles.label}>Engine CC <Text style={styles.required}>*</Text></Text>
                  <TextInput
                    keyboardType="number-pad"
                    onChangeText={setEngineCc}
                    placeholder="Enter engine CC"
                    placeholderTextColor={colors.placeholder}
                    style={styles.input}
                    value={engineCc}
                  />
                </View>

                <View style={styles.columnField}>
                  <Text style={styles.label}>Registration No <Text style={styles.required}>*</Text></Text>
                  <TextInput
                    autoCapitalize="characters"
                    onChangeText={setRegistrationNo}
                    placeholder="Enter reg no"
                    placeholderTextColor={colors.placeholder}
                    style={styles.input}
                    value={registrationNo}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Additional Info</Text>
                <TextInput
                  maxLength={1000}
                  multiline
                  onChangeText={setAdditionalInfo}
                  placeholder="Enter additional information"
                  placeholderTextColor={colors.placeholder}
                  style={[styles.input, styles.textArea]}
                  textAlignVertical="top"
                  value={additionalInfo}
                />
                <Text style={[styles.helpText, infoCharacterCount > 1000 && styles.helpTextError]}>
                  {infoCharacterCount}/1000 characters
                </Text>
              </View>
            </>
          ) : null}

          {currentStep === 1 ? (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={pickDocuments}
                style={({ pressed }) => [styles.fileButton, pressed && styles.pressed]}>
                <Text style={styles.fileButtonText}>Browse Files</Text>
              </Pressable>

              {documents.length ? (
                <View style={styles.documentTable}>
                  {documents.map((document, index) => (
                    <View key={`${document.uri}-${index}`} style={styles.documentRow}>
                      <View style={styles.documentHeader}>
                        <FilePreview colors={colors} document={document} styles={styles} />
                        <Text style={styles.documentFilename}>{document.name}</Text>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() =>
                            confirmAction(
                              'Remove Selected File?',
                              {
                                before: 'This will remove ',
                                strong: document.title || document.name || 'this file',
                                after: ' before saving.',
                              },
                              () => removeDocument(index),
                              true
                            )
                          }
                          style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}>
                          <Text style={styles.removeButtonText}>Remove</Text>
                        </Pressable>
                      </View>

                      <Text style={styles.label}>Title <Text style={styles.required}>*</Text></Text>
                      <TextInput
                        onChangeText={(title) => updateDocument(index, { title })}
                        placeholder="Enter document title"
                        placeholderTextColor={colors.placeholder}
                        style={styles.input}
                        value={document.title}
                      />

                      <View style={styles.twoColumnRow}>
                        <View style={styles.columnField}>
                          <Text style={styles.label}>Issue Date</Text>
                          <DatePickerButton
                            onChange={(issueDate) => updateDocument(index, { issueDate })}
                            colors={colors}
                            styles={styles}
                            value={document.issueDate}
                          />
                        </View>

                        <View style={styles.columnField}>
                          <Text style={styles.label}>Expiry Date</Text>
                          <DatePickerButton
                            onChange={(expiryDate) => updateDocument(index, { expiryDate })}
                            colors={colors}
                            styles={styles}
                            value={document.expiryDate}
                          />
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.panelText}>Selected files will appear here for review.</Text>
              )}
            </>
          ) : null}

          {currentStep === 2 ? (
            <>
              <Text style={styles.reviewTitle}>Information</Text>
              <ReviewRow label="Vehicle Type" styles={styles} value={selectedVehicleType?.label || '-'} />
              <ReviewRow label="Vehicle Name" styles={styles} value={vehicleName || '-'} />
              <ReviewRow label="Engine CC" styles={styles} value={engineCc || '-'} />
              <ReviewRow label="Registration No" styles={styles} value={registrationNo || '-'} />
              <ReviewRow label="Additional Info" styles={styles} value={additionalInfo || '-'} />

              <Text style={styles.reviewTitle}>Documents</Text>
              {documents.length ? documents.map((document, index) => (
                <View key={`${document.uri}-review-${index}`} style={styles.reviewDocument}>
                  <ReviewRow label="File" styles={styles} value={document.name} />
                  <ReviewRow label="Title" styles={styles} value={document.title || '-'} />
                  <ReviewRow label="Issue Date" styles={styles} value={document.issueDate || '-'} />
                  <ReviewRow label="Expiry Date" styles={styles} value={document.expiryDate || '-'} />
                </View>
              )) : <Text style={styles.panelText}>No documents selected.</Text>}
            </>
          ) : null}
        </KeyboardAwareScrollView>

        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            onPress={() => (isFirstStep ? router.back() : setCurrentStep((step) => step - 1))}
            style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
            <Text style={styles.secondaryButtonText}>{isFirstStep ? 'Cancel' : 'Back'}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={!canGoNext}
            onPress={() => {
              if (isLastStep) {
                confirmAction(
                  'Submit Vehicle Request?',
                  'This will save the vehicle request and selected files.',
                  submitVehicleRequest
                );
                return;
              }

              setCurrentStep((step) => step + 1);
            }}
            style={({ pressed }) => [
              styles.primaryButton,
              !canGoNext && styles.disabledButton,
              pressed && canGoNext && styles.pressed,
            ]}>
            <Text style={styles.primaryButtonText}>{isLastStep ? 'Submit' : 'Next'}</Text>
          </Pressable>
        </View>
        <ConfirmDialog />
      </View>
    </SafeAreaView>
  );
}

function ReviewRow({
  label,
  styles,
  value,
}: {
  label: string;
  styles: ReturnType<typeof createStyles>;
  value: string;
}) {
  return (
    <View style={styles.reviewRow}>
      <Text style={styles.reviewLabel}>{label}</Text>
      <Text style={styles.reviewValue}>{value}</Text>
    </View>
  );
}

function FilePreview({
  colors,
  document,
  styles,
}: {
  colors: AppThemeColors;
  document: VehicleDocument;
  styles: ReturnType<typeof createStyles>;
}) {
  if (document.mimeType.startsWith('image/')) {
    return <Image source={{ uri: document.uri }} style={styles.filePreviewImage} />;
  }

  return (
    <View style={styles.filePreviewIcon}>
      <SymbolView
        name={{ ios: 'doc.fill', android: 'picture_as_pdf', web: 'picture_as_pdf' }}
        size={22}
        tintColor={colors.danger}
      />
    </View>
  );
}

function DatePickerButton({
  colors,
  onChange,
  styles,
  value,
}: {
  colors: AppThemeColors;
  onChange: (value: string) => void;
  styles: ReturnType<typeof createStyles>;
  value: string;
}) {
  const [isOpen, setIsOpen] = useState(false);

  function handleDateChange(event: DateTimePickerEvent, selectedDate?: Date) {
    setIsOpen(false);

    if (event.type === 'dismissed' || !selectedDate) {
      return;
    }

    onChange(toDateInputValue(selectedDate));
  }

  return (
    <View style={styles.datePickerRow}>
      <Pressable
        accessibilityRole="button"
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => [styles.datePickerButton, pressed && styles.pressed]}>
        <Text style={[styles.datePickerText, !value && styles.placeholderText]}>
          {value || 'Select date'}
        </Text>
        <SymbolView
          name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
          size={17}
          tintColor={colors.primary}
        />
      </Pressable>
      {value ? (
        <Pressable
          accessibilityLabel="Clear date"
          accessibilityRole="button"
          onPress={() => onChange('')}
          style={({ pressed }) => [styles.clearDateButton, pressed && styles.pressed]}>
          <Text style={styles.clearDateText}>Clear</Text>
        </Pressable>
      ) : null}
      {isOpen ? (
        <DateTimePicker
          mode="date"
          onChange={handleDateChange}
          value={parseDatePickerValue(value)}
        />
      ) : null}
    </View>
  );
}

function getDefaultDocumentTitle(filename: string) {
  return filename.replace(/\.[^.]+$/, '');
}

function parseDatePickerValue(value: string) {
  if (!value) {
    return new Date();
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function toDateInputValue(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function parseJsonResponse(responseText: string) {
  try {
    return JSON.parse(responseText);
  } catch {
    return {
      success: false,
      message: responseText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
    };
  }
}

function createStyles(colors: AppThemeColors) {
  return StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  container: {
    flex: 1,
    padding: 18,
  },
  header: {
    marginBottom: 18,
    paddingTop: 10,
  },
  title: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '700',
  },
  stepText: {
    color: colors.textMuted,
    fontSize: 14,
    marginTop: 4,
  },
  stepper: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
    padding: 14,
  },
  stepItem: {
    alignItems: 'center',
    flex: 1,
    gap: 7,
  },
  stepDot: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 17,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  stepDotActive: {
    backgroundColor: colors.primary,
  },
  stepDotText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  stepDotTextActive: {
    color: colors.primaryText,
  },
  stepLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  stepLabelActive: {
    color: colors.text,
  },
  errorText: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
    borderRadius: 7,
    borderWidth: 1,
    color: colors.danger,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  panel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
  },
  panelContent: {
    padding: 18,
    paddingBottom: 80,
  },
  panelText: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  twoColumnRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  columnField: {
    flex: 1,
  },
  fieldGroup: {
    marginBottom: 16,
  },
  label: {
    color: colors.textLabel,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 7,
  },
  required: {
    color: colors.danger,
  },
  input: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.inputBorder,
    borderRadius: 7,
    borderWidth: 1,
    color: colors.text,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  textArea: {
    minHeight: 132,
    paddingTop: 12,
  },
  helpText: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 6,
    textAlign: 'right',
  },
  helpTextError: {
    color: colors.danger,
  },
  selectButton: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.inputBorder,
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 12,
  },
  selectText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  placeholderText: {
    color: colors.placeholder,
  },
  optionList: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 7,
    borderWidth: 1,
    marginTop: 6,
    maxHeight: 220,
    overflow: 'hidden',
  },
  optionRow: {
    borderBottomColor: colors.borderSoft,
    borderBottomWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  optionText: {
    color: colors.text,
    fontSize: 15,
  },
  fileButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 7,
    justifyContent: 'center',
    minHeight: 48,
  },
  fileButtonText: {
    color: colors.primaryText,
    fontSize: 16,
    fontWeight: '700',
  },
  documentTable: {
    gap: 12,
    marginTop: 14,
  },
  documentRow: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    padding: 12,
  },
  documentHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  filePreviewImage: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: 6,
    height: 42,
    width: 42,
  },
  filePreviewIcon: {
    alignItems: 'center',
    backgroundColor: colors.dangerBg,
    borderRadius: 6,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  documentFilename: {
    color: colors.text,
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  removeButton: {
    backgroundColor: colors.dangerBg,
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  removeButtonText: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '700',
  },
  datePickerRow: {
    gap: 7,
  },
  datePickerButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.inputBorder,
    borderRadius: 7,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 12,
  },
  datePickerText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  clearDateButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 7,
    justifyContent: 'center',
    minHeight: 30,
    paddingHorizontal: 10,
  },
  clearDateText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  reviewTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
    marginTop: 2,
  },
  reviewRow: {
    borderBottomColor: colors.borderSoft,
    borderBottomWidth: 1,
    paddingVertical: 9,
  },
  reviewLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 3,
    textTransform: 'uppercase',
  },
  reviewValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  reviewDocument: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: 8,
    marginBottom: 12,
    paddingHorizontal: 10,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 14,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 7,
    flex: 1,
    justifyContent: 'center',
    minHeight: 50,
  },
  primaryButtonText: {
    color: colors.primaryText,
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 7,
    flex: 1,
    justifyContent: 'center',
    minHeight: 50,
  },
  secondaryButtonText: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  disabledButton: {
    backgroundColor: colors.primaryDisabled,
  },
  pressed: {
    opacity: 0.78,
  },
  });
}
