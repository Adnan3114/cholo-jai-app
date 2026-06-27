import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { File } from 'expo-file-system';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Linking,
  Modal,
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

const DOCUMENT_BASE_URL = 'http://103.198.138.236:8081';
const allowedDocumentTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];

type VehicleDocument = {
  oid: number | string;
  title: string | null;
  filename: string | null;
  mimetype: string | null;
  updatedAt: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  filePath: string | null;
  fileVirtual: string | null;
};

type OwnedVehicle = {
  id: number | string;
  typeId: number | string | null;
  typeTitle: string | null;
  name: string | null;
  engineCc: string | null;
  registrationNo: string | null;
  additionalInfo: string | null;
  status: string | null;
  isActive: number | null;
  documents: VehicleDocument[];
};

type VehicleType = {
  label: string;
  value: string | number;
};

type VehicleEditForm = {
  typeId: string | number;
  name: string;
  engineCc: string;
  registrationNo: string;
  additionalInfo: string;
};

type DocumentEditForm = {
  title: string;
  issueDate: string;
  expiryDate: string;
  replacementFile: File | null;
  replacementUri: string;
  replacementFilename: string;
  replacementMimeType: string;
};

type NewVehicleDocument = {
  file: File;
  uri: string;
  filename: string;
  mimeType: string;
  title: string;
  issueDate: string;
  expiryDate: string;
};

type PreviewFile = {
  uri: string;
  mimetype: string | null;
  filename: string | null;
};

export default function VehiclesScreen() {
  const colors = useAppTheme();
  const styles = createStyles(colors);
  const params = useLocalSearchParams<{ successMessage?: string }>();
  const routeSuccessMessage = Array.isArray(params.successMessage)
    ? params.successMessage[0]
    : params.successMessage;
  const { sessionToken, user } = useSession();
  const { ConfirmDialog, confirmAction } = useConfirmDialog();
  const [vehicles, setVehicles] = useState<OwnedVehicle[]>([]);
  const [vehicleTypes, setVehicleTypes] = useState<VehicleType[]>([]);
  const [openTypePickerVehicleId, setOpenTypePickerVehicleId] = useState('');
  const [editingVehicleId, setEditingVehicleId] = useState('');
  const [editingDocumentKey, setEditingDocumentKey] = useState('');
  const [editForms, setEditForms] = useState<Record<string, VehicleEditForm>>({});
  const [documentEditForms, setDocumentEditForms] = useState<Record<string, DocumentEditForm>>({});
  const [newVehicleDocuments, setNewVehicleDocuments] = useState<Record<string, NewVehicleDocument[]>>({});
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
  const [expandedVehicleIds, setExpandedVehicleIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [savingVehicleId, setSavingVehicleId] = useState('');
  const [savingDocumentKey, setSavingDocumentKey] = useState('');
  const [deletingDocumentKey, setDeletingDocumentKey] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState(routeSuccessMessage || '');

  useEffect(() => {
    if (!user || !sessionToken) {
      router.replace('/');
    }
  }, [sessionToken, user]);

  const loadOwnedVehicles = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await fetch(`${API_BASE_URL}/api/my-vehicles`, {
        headers: {
          'x-session-token': sessionToken,
        },
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        setErrorMessage(data.message || 'Could not load your vehicles.');
        return;
      }

      setVehicles(data.vehicles || []);
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error);

      setErrorMessage(`Could not connect to the vehicle server. ${details}`);
    } finally {
      setIsLoading(false);
    }
  }, [sessionToken]);

  const loadVehicleTypes = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/vehicle-types`, {
        headers: {
          'x-session-token': sessionToken,
        },
      });
      const data = await response.json();

      if (response.ok && data.success) {
        setVehicleTypes(data.types || []);
      }
    } catch {
      setVehicleTypes([]);
    }
  }, [sessionToken]);

  async function previewDocumentFile(file: PreviewFile) {
    if (file.mimetype?.startsWith('image/')) {
      setPreviewFile(file);
      return;
    }

    try {
      await Linking.openURL(file.uri);
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error);

      setErrorMessage(`Could not open this document. ${details}`);
    }
  }

  useEffect(() => {
    if (!sessionToken) {
      return;
    }

    const timer = setTimeout(() => {
      loadOwnedVehicles();
      loadVehicleTypes();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadOwnedVehicles, loadVehicleTypes, sessionToken]);

  function toggleVehicle(vehicleId: string | number) {
    setExpandedVehicleIds((currentIds) => {
      const nextIds = new Set(currentIds);
      const key = String(vehicleId);

      if (nextIds.has(key)) {
        nextIds.delete(key);
      } else {
        nextIds.add(key);
      }

      return nextIds;
    });
  }

  function startEditing(vehicle: OwnedVehicle) {
    const key = String(vehicle.id);

    setEditingVehicleId(key);
    setOpenTypePickerVehicleId('');
    setEditForms((currentForms) => ({
      ...currentForms,
      [key]: currentForms[key] || {
        typeId: vehicle.typeId || '',
        name: vehicle.name || '',
        engineCc: vehicle.engineCc || '',
        registrationNo: vehicle.registrationNo || '',
        additionalInfo: vehicle.additionalInfo || '',
      },
    }));
  }

  function updateEditForm(vehicleId: string | number, updates: Partial<VehicleEditForm>) {
    const key = String(vehicleId);

    setEditForms((currentForms) => ({
      ...currentForms,
      [key]: {
        ...currentForms[key],
        ...updates,
      },
    }));
  }

  async function saveVehicle(vehicle: OwnedVehicle) {
    const key = String(vehicle.id);
    const form = editForms[key];

    if (!form?.typeId || !form.name.trim() || !form.engineCc.trim() || !form.registrationNo.trim()) {
      setErrorMessage('Vehicle type, name, engine CC, and registration no are required.');
      return;
    }

    setSavingVehicleId(key);
    setErrorMessage('');

    try {
      const response = await fetch(`${API_BASE_URL}/api/my-vehicles/${vehicle.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-session-token': sessionToken,
        },
        body: JSON.stringify(form),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        setErrorMessage(data.message || 'Could not update vehicle.');
        return;
      }

      setEditingVehicleId('');
      setOpenTypePickerVehicleId('');
      setSuccessMessage('Vehicle updated successfully.');
      await loadOwnedVehicles();
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error);

      setErrorMessage(`Could not connect to the vehicle update server. ${details}`);
    } finally {
      setSavingVehicleId('');
    }
  }

  async function removeVehicle(vehicle: OwnedVehicle) {
    setErrorMessage('');

    try {
      const response = await fetch(`${API_BASE_URL}/api/my-vehicles/${vehicle.id}/remove`, {
        method: 'POST',
        headers: {
          'x-session-token': sessionToken,
        },
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        setErrorMessage(data.message || 'Could not remove vehicle.');
        return;
      }

      setSuccessMessage('Vehicle removed successfully.');
      await loadOwnedVehicles();
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error);

      setErrorMessage(`Could not connect to the vehicle remove server. ${details}`);
    }
  }

  function resetVehicleEdit(vehicle: OwnedVehicle) {
    const key = String(vehicle.id);

    setOpenTypePickerVehicleId('');
    setEditingVehicleId((currentId) => (currentId === key ? '' : currentId));
    setEditForms((currentForms) => ({
      ...currentForms,
      [key]: {
        typeId: vehicle.typeId || '',
        name: vehicle.name || '',
        engineCc: vehicle.engineCc || '',
        registrationNo: vehicle.registrationNo || '',
        additionalInfo: vehicle.additionalInfo || '',
      },
    }));
  }

  function startEditingDocument(vehicle: OwnedVehicle, document: VehicleDocument) {
    const key = getDocumentKey(vehicle.id, document);

    setEditingDocumentKey(key);
    setDocumentEditForms((currentForms) => ({
      ...currentForms,
      [key]: currentForms[key] || {
        title: document.title || '',
        issueDate: formatInputDate(document.issueDate),
        expiryDate: formatInputDate(document.expiryDate),
        replacementFile: null,
        replacementUri: '',
        replacementFilename: '',
        replacementMimeType: '',
      },
    }));
  }

  function resetDocumentEdit(vehicle: OwnedVehicle, document: VehicleDocument) {
    const key = getDocumentKey(vehicle.id, document);

    setEditingDocumentKey((currentKey) => (currentKey === key ? '' : currentKey));
    setDocumentEditForms((currentForms) => ({
      ...currentForms,
      [key]: {
        title: document.title || '',
        issueDate: formatInputDate(document.issueDate),
        expiryDate: formatInputDate(document.expiryDate),
        replacementFile: null,
        replacementUri: '',
        replacementFilename: '',
        replacementMimeType: '',
      },
    }));
  }

  function updateDocumentEditForm(key: string, updates: Partial<DocumentEditForm>) {
    setDocumentEditForms((currentForms) => ({
      ...currentForms,
      [key]: {
        ...currentForms[key],
        ...updates,
      },
    }));
  }

  async function pickReplacementFile(key: string) {
    const result = await File.pickFileAsync({
      multipleFiles: false,
      mimeTypes: allowedDocumentTypes,
    });

    if (result.canceled) {
      return;
    }

    updateDocumentEditForm(key, {
      replacementFile: result.result,
      replacementUri: result.result.uri,
      replacementFilename: result.result.name,
      replacementMimeType: result.result.type || 'application/octet-stream',
    });
  }

  async function saveDocument(vehicle: OwnedVehicle, document: VehicleDocument) {
    const key = getDocumentKey(vehicle.id, document);
    const form = documentEditForms[key];

    if (!form?.title.trim()) {
      setErrorMessage('Document title is required.');
      return;
    }

    setSavingDocumentKey(key);
    setErrorMessage('');

    try {
      const contentBase64 = form.replacementFile ? await form.replacementFile.base64() : '';
      const response = await fetch(
        `${API_BASE_URL}/api/my-vehicles/${vehicle.id}/documents/${document.oid}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-session-token': sessionToken,
          },
          body: JSON.stringify({
            title: form.title.trim(),
            issueDate: form.issueDate.trim() || null,
            expiryDate: form.expiryDate.trim() || null,
            filename: form.replacementFilename,
            mimeType: form.replacementMimeType,
            contentBase64,
          }),
        }
      );
      const data = await response.json();

      if (!response.ok || !data.success) {
        setErrorMessage(data.message || 'Could not update document.');
        return;
      }

      setEditingDocumentKey('');
      setSuccessMessage('File updated successfully.');
      await loadOwnedVehicles();
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error);

      setErrorMessage(`Could not connect to the document update server. ${details}`);
    } finally {
      setSavingDocumentKey('');
    }
  }

  async function removeDocument(vehicle: OwnedVehicle, document: VehicleDocument) {
    const key = getDocumentKey(vehicle.id, document);

    setDeletingDocumentKey(key);
    setErrorMessage('');

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/my-vehicles/${vehicle.id}/documents/${document.oid}/remove`,
        {
          method: 'POST',
          headers: {
            'x-session-token': sessionToken,
          },
        }
      );
      const data = await response.json();

      if (!response.ok || !data.success) {
        setErrorMessage(data.message || 'Could not remove document.');
        return;
      }

      setEditingDocumentKey((currentKey) => (currentKey === key ? '' : currentKey));
      setSuccessMessage('File deleted successfully.');
      await loadOwnedVehicles();
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error);

      setErrorMessage(`Could not connect to the document remove server. ${details}`);
    } finally {
      setDeletingDocumentKey('');
    }
  }

  async function pickNewVehicleFiles(vehicle: OwnedVehicle) {
    const result = await File.pickFileAsync({
      multipleFiles: true,
      mimeTypes: allowedDocumentTypes,
    });

    if (result.canceled) {
      return;
    }

    const key = String(vehicle.id);

    setNewVehicleDocuments((currentRows) => ({
      ...currentRows,
      [key]: [
        ...(currentRows[key] || []),
        ...result.result.map((file) => ({
          file,
          uri: file.uri,
          filename: file.name,
          mimeType: file.type || 'application/octet-stream',
          title: getDefaultDocumentTitle(file.name),
          issueDate: '',
          expiryDate: '',
        })),
      ],
    }));
  }

  function updateNewVehicleDocument(
    vehicle: OwnedVehicle,
    index: number,
    updates: Partial<NewVehicleDocument>
  ) {
    const key = String(vehicle.id);

    setNewVehicleDocuments((currentRows) => ({
      ...currentRows,
      [key]: (currentRows[key] || []).map((documentRow, documentIndex) =>
        documentIndex === index ? { ...documentRow, ...updates } : documentRow
      ),
    }));
  }

  function removeNewVehicleDocument(vehicle: OwnedVehicle, index: number) {
    const key = String(vehicle.id);

    setNewVehicleDocuments((currentRows) => ({
      ...currentRows,
      [key]: (currentRows[key] || []).filter((documentRow, documentIndex) => documentIndex !== index),
    }));
  }

  function resetNewVehicleDocuments(vehicle: OwnedVehicle) {
    const key = String(vehicle.id);

    setNewVehicleDocuments((currentRows) => ({
      ...currentRows,
      [key]: [],
    }));
  }

  async function saveNewVehicleDocuments(vehicle: OwnedVehicle) {
    const key = String(vehicle.id);
    const documents = newVehicleDocuments[key] || [];

    if (!documents.length) {
      setErrorMessage('Please select at least one file.');
      return;
    }

    if (documents.some((documentRow) => !documentRow.title.trim())) {
      setErrorMessage('Document title is required for every selected file.');
      return;
    }

    setErrorMessage('');

    try {
      const encodedDocuments = await Promise.all(
        documents.map(async (documentRow) => ({
          filename: documentRow.filename,
          mimeType: documentRow.mimeType,
          title: documentRow.title.trim(),
          issueDate: documentRow.issueDate.trim() || null,
          expiryDate: documentRow.expiryDate.trim() || null,
          contentBase64: await documentRow.file.base64(),
        }))
      );
      const response = await fetch(`${API_BASE_URL}/api/my-vehicles/${vehicle.id}/documents`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-session-token': sessionToken,
        },
        body: JSON.stringify({
          documents: encodedDocuments,
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        setErrorMessage(data.message || 'Could not add vehicle documents.');
        return;
      }

      resetNewVehicleDocuments(vehicle);
      setSuccessMessage('Files added successfully.');
      await loadOwnedVehicles();
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error);

      setErrorMessage(`Could not connect to the document add server. ${details}`);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable
            accessibilityLabel="Back"
            accessibilityRole="button"
            onPress={() => router.back()}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <SymbolView
              name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
              size={22}
              tintColor={colors.primary}
            />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.title}>My Vehicles</Text>
            <Text style={styles.subtitle}>{vehicles.length} owned vehicles</Text>
          </View>
          <Pressable
            accessibilityLabel="Add vehicle"
            accessibilityRole="button"
            onPress={() => router.push('/vehicle-entry')}
            style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
            <SymbolView
              name={{ ios: 'plus', android: 'add', web: 'add' }}
              size={22}
              tintColor={colors.primaryText}
            />
          </Pressable>
        </View>

        {successMessage ? (
          <TemporaryMessage
            message={successMessage}
            onHidden={() => setSuccessMessage('')}
            textStyle={styles.successText}
            wrapperStyle={styles.successMessageWrapper}
          />
        ) : null}
        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

        {isLoading ? (
          <View style={styles.loadingPanel}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.helpText}>Loading vehicles...</Text>
          </View>
        ) : null}

        {!isLoading && !vehicles.length ? (
          <View style={styles.emptyPanel}>
            <Text style={styles.emptyTitle}>No vehicles found</Text>
            <Text style={styles.helpText}>Add a vehicle to see it here.</Text>
          </View>
        ) : null}

        <KeyboardAwareScrollView
          keyboardVerticalOffset={18}
          style={styles.list}
          contentContainerStyle={styles.listContent}>
          {vehicles.map((vehicle) => {
            const isExpanded = expandedVehicleIds.has(String(vehicle.id));
            const isEditing = editingVehicleId === String(vehicle.id);
            const editForm = editForms[String(vehicle.id)];
            const newDocuments = newVehicleDocuments[String(vehicle.id)] || [];
            const selectedType = vehicleTypes.find(
              (type) => String(type.value) === String(editForm?.typeId)
            );

            return (
              <View key={String(vehicle.id)} style={styles.vehicleCard}>
                <Pressable
                  accessibilityLabel={isExpanded ? 'Collapse documents' : 'Expand documents'}
                  accessibilityRole="button"
                  disabled={isEditing}
                  onPress={() => toggleVehicle(vehicle.id)}
                  style={({ pressed }) => [styles.vehicleHeader, pressed && !isEditing && styles.pressed]}>
                  <Pressable
                    accessibilityLabel={isExpanded ? 'Collapse documents' : 'Expand documents'}
                    accessibilityRole="button"
                    onPress={() => toggleVehicle(vehicle.id)}
                    style={({ pressed }) => [styles.expandButton, pressed && styles.pressed]}>
                    <RotatingChevron colors={colors} isExpanded={isExpanded} />
                  </Pressable>
                  <View style={styles.vehicleInfo}>
                    {isEditing && editForm ? (
                      <View style={styles.editFields}>
                        <Text style={styles.label}>Vehicle Type <Text style={styles.required}>*</Text></Text>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() =>
                            setOpenTypePickerVehicleId((currentId) =>
                              currentId === String(vehicle.id) ? '' : String(vehicle.id)
                            )
                          }
                          style={({ pressed }) => [styles.selectButton, pressed && styles.pressed]}>
                          <Text style={[styles.selectText, !selectedType && styles.placeholderText]}>
                            {selectedType?.label || 'Select type'}
                          </Text>
                        </Pressable>
                        {openTypePickerVehicleId === String(vehicle.id) ? (
                          <View style={styles.optionList}>
                            {vehicleTypes.map((type) => (
                              <Pressable
                                accessibilityRole="button"
                                key={String(type.value)}
                                onPress={() => {
                                  updateEditForm(vehicle.id, { typeId: type.value });
                                  setOpenTypePickerVehicleId('');
                                }}
                                style={({ pressed }) => [styles.optionRow, pressed && styles.pressed]}>
                                <Text style={styles.optionText}>{type.label}</Text>
                              </Pressable>
                            ))}
                          </View>
                        ) : null}

                        <View style={styles.twoColumnRow}>
                          <View style={styles.columnField}>
                            <Text style={styles.label}>Vehicle Name <Text style={styles.required}>*</Text></Text>
                            <TextInput
                              onChangeText={(name) => updateEditForm(vehicle.id, { name })}
                              placeholder="Vehicle name"
                              placeholderTextColor={colors.placeholder}
                              style={styles.input}
                              value={editForm.name}
                            />
                          </View>
                          <View style={styles.columnField}>
                            <Text style={styles.label}>Engine CC <Text style={styles.required}>*</Text></Text>
                            <TextInput
                              onChangeText={(engineCc) => updateEditForm(vehicle.id, { engineCc })}
                              placeholder="Engine CC"
                              placeholderTextColor={colors.placeholder}
                              style={styles.input}
                              value={editForm.engineCc}
                            />
                          </View>
                        </View>

                        <Text style={styles.label}>Registration No <Text style={styles.required}>*</Text></Text>
                        <TextInput
                          autoCapitalize="characters"
                          onChangeText={(registrationNo) => updateEditForm(vehicle.id, { registrationNo })}
                          placeholder="Registration no"
                          placeholderTextColor={colors.placeholder}
                          style={styles.input}
                          value={editForm.registrationNo}
                        />

                        <Text style={styles.label}>Additional Info</Text>
                        <TextInput
                          multiline
                          onChangeText={(additionalInfo) => updateEditForm(vehicle.id, { additionalInfo })}
                          placeholder="Additional info"
                          placeholderTextColor={colors.placeholder}
                          style={[styles.input, styles.textArea]}
                          textAlignVertical="top"
                          value={editForm.additionalInfo}
                        />
                      </View>
                    ) : (
                      <>
                        <Text style={styles.vehicleName}>{vehicle.name || `Vehicle ${vehicle.id}`}</Text>
                        <Text style={styles.vehicleMeta}>
                          {vehicle.typeTitle || 'Vehicle'} | {vehicle.registrationNo || 'No registration'}
                        </Text>
                        <Text style={styles.vehicleMeta}>
                          Engine CC: {vehicle.engineCc || '-'} | Docs: {vehicle.documents.length}
                        </Text>
                      </>
                    )}
                  </View>
                </Pressable>

                <View style={styles.cardActions}>
                  <Pressable
                    accessibilityLabel="Reset vehicle edit"
                    accessibilityRole="button"
                    onPress={() => resetVehicleEdit(vehicle)}
                    style={({ pressed }) => [styles.refreshAction, pressed && styles.pressed]}>
                    <SymbolView
                      name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }}
                      size={18}
                      tintColor={colors.primary}
                    />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={savingVehicleId === String(vehicle.id)}
                    onPress={() =>
                      isEditing
                        ? confirmAction(
                            'Save Vehicle Changes?',
                            'This will update the vehicle information.',
                            () => saveVehicle(vehicle)
                          )
                        : startEditing(vehicle)
                    }
                    style={({ pressed }) => [
                      styles.secondaryAction,
                      isEditing && styles.saveAction,
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[styles.secondaryActionText, isEditing && styles.saveActionText]}>
                      {savingVehicleId === String(vehicle.id) ? 'Saving...' : isEditing ? 'Save' : 'Edit'}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      confirmAction(
                        'Remove Vehicle?',
                        {
                          before: 'This will remove vehicle ',
                          strong: vehicle.name || `Vehicle ${vehicle.id}`,
                          after: '.',
                        },
                        () => removeVehicle(vehicle),
                        true
                      )
                    }
                    style={({ pressed }) => [styles.dangerAction, pressed && styles.pressed]}>
                    <Text style={styles.dangerActionText}>Remove</Text>
                  </Pressable>
                </View>

                <VehicleDocuments
                  colors={colors}
                  deletingDocumentKey={deletingDocumentKey}
                  documentEditForms={documentEditForms}
                  documents={vehicle.documents}
                  editingDocumentKey={editingDocumentKey}
                  isExpanded={isExpanded}
                  newDocuments={newDocuments}
                  onEditDocument={(document) => startEditingDocument(vehicle, document)}
                  onPickNewFiles={() => pickNewVehicleFiles(vehicle)}
                  onPickReplacement={pickReplacementFile}
                  onPreviewFile={previewDocumentFile}
                  onRemoveDocument={(document) =>
                    confirmAction(
                      'Delete File?',
                      {
                        before: 'This will delete ',
                        strong: document.title || document.filename || 'this file',
                        after: ' from the vehicle.',
                      },
                      () => removeDocument(vehicle, document),
                      true
                    )
                  }
                  onRemoveNewDocument={(index) =>
                    confirmAction(
                      'Remove Selected File?',
                      {
                        before: 'This will remove ',
                        strong: newDocuments[index]?.title || newDocuments[index]?.filename || 'this selected file',
                        after: ' before saving.',
                      },
                      () => removeNewVehicleDocument(vehicle, index),
                      true
                    )
                  }
                  onResetDocument={(document) => resetDocumentEdit(vehicle, document)}
                  onResetNewDocuments={() => resetNewVehicleDocuments(vehicle)}
                  onSaveNewDocuments={() =>
                    confirmAction(
                      'Save Files?',
                      'This will add the selected files to this vehicle.',
                      () => saveNewVehicleDocuments(vehicle)
                    )
                  }
                  onSaveDocument={(document) =>
                    confirmAction(
                      'Save File Changes?',
                      {
                        before: 'This will update ',
                        strong: document.title || document.filename || 'this file',
                        after: ' information.',
                      },
                      () => saveDocument(vehicle, document)
                    )
                  }
                  onUpdateNewDocument={(index, updates) => updateNewVehicleDocument(vehicle, index, updates)}
                  onUpdateDocumentForm={updateDocumentEditForm}
                  savingDocumentKey={savingDocumentKey}
                  styles={styles}
                  vehicle={vehicle}
                />
              </View>
            );
          })}
        </KeyboardAwareScrollView>

        <Modal
          animationType="fade"
          transparent
          visible={Boolean(previewFile)}
          onRequestClose={() => setPreviewFile(null)}>
          <View style={styles.previewModal}>
            <Pressable
              accessibilityLabel="Close preview"
              accessibilityRole="button"
              onPress={() => setPreviewFile(null)}
              style={styles.previewBackdrop}
            />
            <View style={styles.previewContent}>
              {previewFile?.mimetype?.startsWith('image/') ? (
                <Image source={{ uri: previewFile.uri }} style={styles.fullPreviewImage} />
              ) : (
                <View style={styles.fullPreviewFile}>
                  <SymbolView
                    name={{ ios: 'doc.fill', android: 'picture_as_pdf', web: 'picture_as_pdf' }}
                    size={58}
                    tintColor={colors.danger}
                  />
                  <Text style={styles.fullPreviewText}>{previewFile?.filename || 'PDF document'}</Text>
                </View>
              )}
            </View>
          </View>
        </Modal>
        <ConfirmDialog />
      </View>
    </SafeAreaView>
  );
}

function VehicleDocuments({
  colors,
  deletingDocumentKey,
  documentEditForms,
  documents,
  editingDocumentKey,
  isExpanded,
  newDocuments,
  onEditDocument,
  onPickNewFiles,
  onPickReplacement,
  onPreviewFile,
  onRemoveDocument,
  onRemoveNewDocument,
  onResetDocument,
  onResetNewDocuments,
  onSaveNewDocuments,
  onSaveDocument,
  onUpdateNewDocument,
  onUpdateDocumentForm,
  savingDocumentKey,
  styles,
  vehicle,
}: {
  colors: AppThemeColors;
  deletingDocumentKey: string;
  documentEditForms: Record<string, DocumentEditForm>;
  documents: VehicleDocument[];
  editingDocumentKey: string;
  isExpanded: boolean;
  newDocuments: NewVehicleDocument[];
  onEditDocument: (document: VehicleDocument) => void;
  onPickNewFiles: () => void;
  onPickReplacement: (key: string) => void;
  onPreviewFile: (file: PreviewFile) => void;
  onRemoveDocument: (document: VehicleDocument) => void;
  onRemoveNewDocument: (index: number) => void;
  onResetDocument: (document: VehicleDocument) => void;
  onResetNewDocuments: () => void;
  onSaveNewDocuments: () => void;
  onSaveDocument: (document: VehicleDocument) => void;
  onUpdateNewDocument: (index: number, updates: Partial<NewVehicleDocument>) => void;
  onUpdateDocumentForm: (key: string, updates: Partial<DocumentEditForm>) => void;
  savingDocumentKey: string;
  styles: ReturnType<typeof createStyles>;
  vehicle: OwnedVehicle;
}) {
  const [progress] = useState(() => new Animated.Value(isExpanded ? 1 : 0));

  useEffect(() => {
    Animated.timing(progress, {
      duration: 180,
      easing: Easing.out(Easing.cubic),
      toValue: isExpanded ? 1 : 0,
      useNativeDriver: false,
    }).start();
  }, [isExpanded, progress]);

  const maxHeight = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 900],
  });

  return (
    <Animated.View
      style={[
        styles.documentRegion,
        isExpanded && styles.documentRegionExpanded,
        { maxHeight, opacity: progress },
      ]}>
      {documents.length ? documents.map((document, index) => (
        <DocumentRow
          colors={colors}
          document={document}
          editForm={documentEditForms[getDocumentKey(vehicle.id, document)]}
          isDeleting={deletingDocumentKey === getDocumentKey(vehicle.id, document)}
          isEditing={editingDocumentKey === getDocumentKey(vehicle.id, document)}
          isSaving={savingDocumentKey === getDocumentKey(vehicle.id, document)}
          key={`${vehicle.id}-${document.oid || document.fileVirtual || index}`}
          onEdit={() => onEditDocument(document)}
          onPickReplacement={() => onPickReplacement(getDocumentKey(vehicle.id, document))}
          onPreview={(file) => onPreviewFile(file)}
          onRemove={() => onRemoveDocument(document)}
          onReset={() => onResetDocument(document)}
          onSave={() => onSaveDocument(document)}
          onUpdate={(updates) => onUpdateDocumentForm(getDocumentKey(vehicle.id, document), updates)}
          styles={styles}
        />
      )) : (
        <Text style={styles.helpText}>No documents assigned to this vehicle.</Text>
      )}

      <View style={styles.addFileRegion}>
        <Pressable
          accessibilityRole="button"
          onPress={onPickNewFiles}
          style={({ pressed }) => [styles.addFileButton, pressed && styles.pressed]}>
          <SymbolView
            name={{ ios: 'doc.badge.plus', android: 'note_add', web: 'note_add' }}
            size={18}
            tintColor={colors.primaryText}
          />
          <Text style={styles.addFileButtonText}>Add File</Text>
        </Pressable>
      </View>

      <NewVehicleDocuments
        colors={colors}
        documents={newDocuments}
        onPreviewFile={onPreviewFile}
        onRemove={onRemoveNewDocument}
        onReset={onResetNewDocuments}
        onSave={onSaveNewDocuments}
        onUpdate={onUpdateNewDocument}
        styles={styles}
      />
    </Animated.View>
  );
}

function TemporaryMessage({
  message,
  onHidden,
  textStyle,
  wrapperStyle,
}: {
  message: string;
  onHidden: () => void;
  textStyle: object;
  wrapperStyle: object;
}) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      duration: 180,
      easing: Easing.out(Easing.cubic),
      toValue: 1,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      Animated.timing(progress, {
        duration: 360,
        easing: Easing.inOut(Easing.cubic),
        toValue: 0,
        useNativeDriver: true,
      }).start(onHidden);
    }, 3000);

    return () => clearTimeout(timer);
  }, [message, onHidden, progress]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-6, 0],
  });

  return (
    <Animated.View style={[wrapperStyle, { opacity: progress, transform: [{ translateY }] }]}>
      <Text style={textStyle}>{message}</Text>
    </Animated.View>
  );
}

function NewVehicleDocuments({
  colors,
  documents,
  onPreviewFile,
  onRemove,
  onReset,
  onSave,
  onUpdate,
  styles,
}: {
  colors: AppThemeColors;
  documents: NewVehicleDocument[];
  onPreviewFile: (file: PreviewFile) => void;
  onRemove: (index: number) => void;
  onReset: () => void;
  onSave: () => void;
  onUpdate: (index: number, updates: Partial<NewVehicleDocument>) => void;
  styles: ReturnType<typeof createStyles>;
}) {
  if (!documents.length) {
    return null;
  }

  return (
    <View style={styles.newDocumentsRegion}>
      {documents.map((documentRow, index) => (
        <NewDocumentRow
          colors={colors}
          documentRow={documentRow}
          index={index}
          key={`${documentRow.uri}-${index}`}
          onPreviewFile={onPreviewFile}
          onRemove={() => onRemove(index)}
          onUpdate={(updates) => onUpdate(index, updates)}
          styles={styles}
        />
      ))}

      <View style={styles.newDocumentActions}>
        <Pressable
          accessibilityRole="button"
          onPress={onReset}
          style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}>
          <Text style={styles.secondaryActionText}>Reset</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onSave}
          style={({ pressed }) => [styles.secondaryAction, styles.saveAction, pressed && styles.pressed]}>
          <Text style={[styles.secondaryActionText, styles.saveActionText]}>Save Files</Text>
        </Pressable>
      </View>
    </View>
  );
}

function NewDocumentRow({
  colors,
  documentRow,
  onPreviewFile,
  onRemove,
  onUpdate,
  styles,
}: {
  colors: AppThemeColors;
  documentRow: NewVehicleDocument;
  index: number;
  onPreviewFile: (file: PreviewFile) => void;
  onRemove: () => void;
  onUpdate: (updates: Partial<NewVehicleDocument>) => void;
  styles: ReturnType<typeof createStyles>;
}) {
  const [openDatePicker, setOpenDatePicker] = useState<'' | 'issueDate' | 'expiryDate'>('');

  function handleDateChange(event: DateTimePickerEvent, selectedDate?: Date) {
    const field = openDatePicker;

    setOpenDatePicker('');

    if (event.type === 'dismissed' || !selectedDate || !field) {
      return;
    }

    onUpdate({ [field]: toDateInputValue(selectedDate) });
  }

  return (
    <View style={styles.documentRow}>
      <View style={styles.documentInfo}>
        <View style={styles.documentEditFields}>
          <Text style={styles.documentMeta}>{documentRow.filename}</Text>
          <Text style={styles.label}>Title <Text style={styles.required}>*</Text></Text>
          <View style={styles.documentTitleInputRow}>
            <DocumentPreviewButton
              accessibilityLabel="Preview new document"
              filename={documentRow.filename}
              mimetype={documentRow.mimeType}
              onPreview={onPreviewFile}
              styles={styles}
              colors={colors}
              uri={documentRow.uri}
            />
            <TextInput
              onChangeText={(title) => onUpdate({ title })}
              placeholder="Document title"
              placeholderTextColor={colors.placeholder}
              style={[styles.input, styles.documentTitleInput]}
              value={documentRow.title}
            />
          </View>

          <View style={styles.twoColumnRow}>
            <View style={styles.columnField}>
              <Text style={styles.label}>Issue Date</Text>
              <DatePickerButton
                onClear={() => onUpdate({ issueDate: '' })}
                onPress={() => setOpenDatePicker('issueDate')}
                colors={colors}
                styles={styles}
                value={documentRow.issueDate}
              />
            </View>
            <View style={styles.columnField}>
              <Text style={styles.label}>Expiry Date</Text>
              <DatePickerButton
                onClear={() => onUpdate({ expiryDate: '' })}
                onPress={() => setOpenDatePicker('expiryDate')}
                colors={colors}
                styles={styles}
                value={documentRow.expiryDate}
              />
            </View>
          </View>

          {openDatePicker ? (
            <DateTimePicker
              mode="date"
              onChange={handleDateChange}
              value={parseDatePickerValue(
                openDatePicker === 'issueDate' ? documentRow.issueDate : documentRow.expiryDate
              )}
            />
          ) : null}
        </View>
      </View>

      <Pressable
        accessibilityLabel="Remove selected file"
        accessibilityRole="button"
        onPress={onRemove}
        style={({ pressed }) => [styles.documentResetButton, pressed && styles.pressed]}>
        <SymbolView
          name={{ ios: 'xmark', android: 'close', web: 'close' }}
          size={16}
          tintColor={colors.danger}
        />
      </Pressable>
    </View>
  );
}

function DocumentRow({
  colors,
  document,
  editForm,
  isDeleting,
  isEditing,
  isSaving,
  onEdit,
  onPickReplacement,
  onPreview,
  onRemove,
  onReset,
  onSave,
  onUpdate,
  styles,
}: {
  colors: AppThemeColors;
  document: VehicleDocument;
  editForm?: DocumentEditForm;
  isDeleting: boolean;
  isEditing: boolean;
  isSaving: boolean;
  onEdit: () => void;
  onPickReplacement: () => void;
  onPreview: (file: PreviewFile) => void;
  onRemove: () => void;
  onReset: () => void;
  onSave: () => void;
  onUpdate: (updates: Partial<DocumentEditForm>) => void;
  styles: ReturnType<typeof createStyles>;
}) {
  const [openDatePicker, setOpenDatePicker] = useState<'' | 'issueDate' | 'expiryDate'>('');
  const previewUri = editForm?.replacementUri || getDocumentUrl(document);
  const previewMimeType = editForm?.replacementMimeType || document.mimetype;
  const previewFilename = editForm?.replacementFilename || document.filename;

  function handleDateChange(event: DateTimePickerEvent, selectedDate?: Date) {
    const field = openDatePicker;

    setOpenDatePicker('');

    if (event.type === 'dismissed' || !selectedDate || !field) {
      return;
    }

    onUpdate({ [field]: toDateInputValue(selectedDate) });
  }

  return (
    <View style={styles.documentRow}>
      <Pressable
        accessibilityLabel="Delete document"
        accessibilityRole="button"
        disabled={isDeleting}
        onPress={onRemove}
        style={({ pressed }) => [styles.documentDeleteButton, pressed && styles.pressed]}>
        {isDeleting ? (
          <ActivityIndicator color={colors.danger} size="small" />
        ) : (
          <SymbolView
            name={{ ios: 'trash', android: 'delete', web: 'delete' }}
            size={17}
            tintColor={colors.danger}
          />
        )}
      </Pressable>

      {!isEditing ? (
        <DocumentPreviewButton
          accessibilityLabel="Preview document"
          filename={previewFilename}
          mimetype={previewMimeType}
          onPreview={onPreview}
          colors={colors}
          styles={styles}
          uri={previewUri}
        />
      ) : null}

      <View style={styles.documentInfo}>
        {isEditing && editForm ? (
          <View style={styles.documentEditFields}>
            <Text style={styles.label}>Title <Text style={styles.required}>*</Text></Text>
            <View style={styles.documentTitleInputRow}>
              <DocumentPreviewButton
                accessibilityLabel="Preview document"
                filename={previewFilename}
                mimetype={previewMimeType}
                onPreview={onPreview}
                colors={colors}
                styles={styles}
                uri={previewUri}
              />
              <TextInput
                onChangeText={(title) => onUpdate({ title })}
                placeholder="Document title"
                placeholderTextColor={colors.placeholder}
                style={[styles.input, styles.documentTitleInput]}
                value={editForm.title}
              />
            </View>

            <View style={styles.twoColumnRow}>
              <View style={styles.columnField}>
                <Text style={styles.label}>Issue Date</Text>
                <DatePickerButton
                  onClear={() => onUpdate({ issueDate: '' })}
                  onPress={() => setOpenDatePicker('issueDate')}
                  colors={colors}
                  styles={styles}
                  value={editForm.issueDate}
                />
              </View>
              <View style={styles.columnField}>
                <Text style={styles.label}>Expiry Date</Text>
                <DatePickerButton
                  onClear={() => onUpdate({ expiryDate: '' })}
                  onPress={() => setOpenDatePicker('expiryDate')}
                  colors={colors}
                  styles={styles}
                  value={editForm.expiryDate}
                />
              </View>
            </View>

            {openDatePicker ? (
              <DateTimePicker
                mode="date"
                onChange={handleDateChange}
                value={parseDatePickerValue(
                  openDatePicker === 'issueDate' ? editForm.issueDate : editForm.expiryDate
                )}
              />
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={onPickReplacement}
              style={({ pressed }) => [styles.browseButton, pressed && styles.pressed]}>
              <Text style={styles.browseButtonText}>
                {editForm.replacementFilename || 'Browse Replacement File'}
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={styles.documentTitle}>{document.title || 'Untitled document'}</Text>
            <Text style={styles.documentMeta}>{document.filename || '-'}</Text>
            <Text style={styles.documentMeta}>
              Issue: {formatDate(document.issueDate)} | Expiry: {formatDate(document.expiryDate)}
            </Text>
          </>
        )}
      </View>

      <View style={styles.documentActions}>
        <Pressable
          accessibilityRole="button"
          disabled={isSaving}
          onPress={isEditing ? onSave : onEdit}
          style={({ pressed }) => [
            styles.documentEditButton,
            isEditing && styles.saveAction,
            pressed && styles.pressed,
          ]}>
          <Text style={[styles.documentEditButtonText, isEditing && styles.saveActionText]}>
            {isSaving ? 'Saving...' : isEditing ? 'Save' : 'Edit'}
          </Text>
        </Pressable>
        {isEditing ? (
          <Pressable
            accessibilityLabel="Reset document edit"
            accessibilityRole="button"
            onPress={onReset}
            style={({ pressed }) => [styles.documentResetButton, pressed && styles.pressed]}>
            <SymbolView
              name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }}
              size={16}
              tintColor={colors.primary}
            />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function DocumentPreviewButton({
  accessibilityLabel,
  colors,
  filename,
  mimetype,
  onPreview,
  styles,
  uri,
}: {
  accessibilityLabel: string;
  colors: AppThemeColors;
  filename: string | null;
  mimetype: string | null;
  onPreview: (file: PreviewFile) => void;
  styles: ReturnType<typeof createStyles>;
  uri: string;
}) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="imagebutton"
      onPress={() =>
        onPreview({
          uri,
          mimetype,
          filename,
        })
      }
      style={({ pressed }) => [styles.documentPreview, pressed && styles.pressed]}>
      {mimetype?.startsWith('image/') ? (
        <Image source={{ uri }} style={styles.documentPreviewImage} />
      ) : (
        <SymbolView
          name={getDocumentIconName(mimetype)}
          size={22}
          tintColor={colors.danger}
        />
      )}
    </Pressable>
  );
}

function DatePickerButton({
  colors,
  onClear,
  onPress,
  styles,
  value,
}: {
  colors: AppThemeColors;
  onClear: () => void;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
  value: string;
}) {
  return (
    <View style={styles.datePickerRow}>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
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
          onPress={onClear}
          style={({ pressed }) => [styles.clearDateButton, pressed && styles.pressed]}>
          <Text style={styles.clearDateText}>Clear</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function getDocumentIconName(mimetype: string | null) {
  if (mimetype?.startsWith('image/')) {
    return { ios: 'photo.fill', android: 'image', web: 'image' } as const;
  }

  return { ios: 'doc.fill', android: 'picture_as_pdf', web: 'picture_as_pdf' } as const;
}

function getDocumentKey(vehicleId: string | number, document: VehicleDocument) {
  return `${vehicleId}-${document.oid}`;
}

function getDocumentUrl(document: VehicleDocument) {
  return `${DOCUMENT_BASE_URL}/${document.fileVirtual || ''}`;
}

function getDefaultDocumentTitle(filename: string) {
  return filename.replace(/\.[^.]+$/, '');
}

function RotatingChevron({ colors, isExpanded }: { colors: AppThemeColors; isExpanded: boolean }) {
  const [rotation] = useState(() => new Animated.Value(isExpanded ? 1 : 0));

  useEffect(() => {
    Animated.timing(rotation, {
      duration: 180,
      easing: Easing.out(Easing.cubic),
      toValue: isExpanded ? 1 : 0,
      useNativeDriver: true,
    }).start();
  }, [isExpanded, rotation]);

  const rotate = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '90deg'],
  });

  return (
    <Animated.View style={{ transform: [{ rotate }] }}>
      <SymbolView
        name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
        size={18}
        tintColor={colors.primary}
      />
    </Animated.View>
  );
}

function formatDate(value: string | null) {
  if (!value) {
    return '-';
  }

  return String(value).slice(0, 10);
}

function formatInputDate(value: string | null) {
  if (!value) {
    return '';
  }

  return String(value).slice(0, 10);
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
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    paddingTop: 8,
  },
  iconButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  headerText: {
    flex: 1,
  },
  title: {
    color: colors.text,
    fontSize: 25,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 14,
    marginTop: 3,
  },
  addButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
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
  successText: {
    backgroundColor: colors.successBg,
    borderColor: colors.successBorder,
    borderRadius: 7,
    borderWidth: 1,
    color: colors.success,
    fontSize: 14,
    lineHeight: 20,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  successMessageWrapper: {
    marginBottom: 12,
  },
  loadingPanel: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: 18,
  },
  emptyPanel: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: 18,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  helpText: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: 12,
    paddingBottom: 80,
  },
  vehicleCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
  },
  vehicleHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  expandButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 17,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  vehicleInfo: {
    flex: 1,
  },
  vehicleName: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  vehicleMeta: {
    color: colors.textMuted,
    fontSize: 13,
    marginTop: 3,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  editFields: {
    gap: 10,
  },
  label: {
    color: colors.textLabel,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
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
    fontSize: 14,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  textArea: {
    minHeight: 94,
    paddingTop: 10,
  },
  twoColumnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  columnField: {
    flex: 1,
  },
  selectButton: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.inputBorder,
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 12,
  },
  selectText: {
    color: colors.text,
    fontSize: 14,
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
    maxHeight: 180,
    overflow: 'hidden',
  },
  optionRow: {
    borderBottomColor: colors.borderSoft,
    borderBottomWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  optionText: {
    color: colors.text,
    fontSize: 14,
  },
  secondaryAction: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 7,
    flex: 1,
    justifyContent: 'center',
    minHeight: 42,
  },
  secondaryActionText: {
    color: colors.primary,
    fontWeight: '700',
  },
  saveAction: {
    backgroundColor: colors.successBg,
  },
  saveActionText: {
    color: colors.success,
  },
  refreshAction: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 7,
    justifyContent: 'center',
    minHeight: 42,
    width: 48,
  },
  dangerAction: {
    alignItems: 'center',
    backgroundColor: colors.dangerBg,
    borderRadius: 7,
    flex: 1,
    justifyContent: 'center',
    minHeight: 42,
  },
  dangerActionText: {
    color: colors.danger,
    fontWeight: '700',
  },
  addFileRegion: {
    marginTop: 10,
  },
  addFileButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 7,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 42,
  },
  addFileButtonText: {
    color: colors.primaryText,
    fontWeight: '700',
  },
  newDocumentsRegion: {
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 10,
    marginTop: 10,
    padding: 10,
  },
  newDocumentActions: {
    flexDirection: 'row',
    gap: 10,
  },
  documentRegion: {
    backgroundColor: colors.surfaceBand,
    borderColor: colors.border,
    borderRadius: 8,
    gap: 10,
    overflow: 'hidden',
  },
  documentRegionExpanded: {
    borderWidth: 1,
    marginTop: 10,
    padding: 10,
  },
  documentRow: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: 8,
    flexDirection: 'row',
    gap: 10,
    padding: 10,
  },
  documentPreview: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 7,
    height: 48,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 48,
  },
  documentPreviewImage: {
    height: 48,
    width: 48,
  },
  documentIcon: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 7,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  documentInfo: {
    flex: 1,
  },
  documentEditFields: {
    gap: 9,
  },
  documentTitleInputRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  documentTitleInput: {
    flex: 1,
  },
  documentTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  documentMeta: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 3,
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
    minHeight: 46,
    paddingHorizontal: 12,
  },
  datePickerText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  clearDateButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 7,
    minHeight: 30,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  clearDateText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  browseButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 7,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 12,
  },
  browseButtonText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  documentActions: {
    gap: 8,
  },
  documentEditButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 7,
    justifyContent: 'center',
    minHeight: 38,
    paddingHorizontal: 12,
  },
  documentEditButtonText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  documentResetButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 7,
    height: 38,
    justifyContent: 'center',
  },
  documentDeleteButton: {
    alignItems: 'center',
    backgroundColor: colors.dangerBg,
    borderRadius: 7,
    height: 38,
    justifyContent: 'center',
  },
  previewModal: {
    flex: 1,
    justifyContent: 'center',
  },
  previewBackdrop: {
    backgroundColor: colors.previewOverlay,
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  previewContent: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
  },
  fullPreviewImage: {
    aspectRatio: 1,
    backgroundColor: colors.surface,
    borderRadius: 8,
    maxHeight: '82%',
    width: '100%',
  },
  fullPreviewFile: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: 24,
    width: '86%',
  },
  fullPreviewText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
  });
}
